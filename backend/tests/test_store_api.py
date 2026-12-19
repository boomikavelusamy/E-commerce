import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("STORE_DATABASE_PATH", str(tmp_path / "store.sqlite3"))
    with TestClient(app) as test_client:
        yield test_client


def valid_order(product_id, quantity=1):
    return {
        "customer_name": "Taylor Example",
        "email": "taylor@example.com",
        "phone": "+1 555 123 4567",
        "address": "123 Garden Street",
        "city": "Portland",
        "postal_code": "97201",
        "delivery_method": "standard",
        "payment_method": "mock_on_delivery",
        "items": [{"product_id": product_id, "quantity": quantity}],
    }


def test_catalog_search_and_category_filter(client):
    response = client.get("/api/products", params={"q": "lamp", "category": "Home"})

    assert response.status_code == 200
    assert [product["name"] for product in response.json()] == ["Glow Desk Lamp"]


def test_order_persists_demo_confirmation_and_decrements_stock(client):
    product = client.get("/api/products/1").json()
    response = client.post("/api/orders", json=valid_order(product["id"], 2))

    assert response.status_code == 201
    order = response.json()
    assert order["payment_status"] == "Demo only — no payment collected"
    assert order["delivery_status"] == "Preparing your mock delivery"
    assert order["total_cents"] == product["price_cents"] * 2 + 600
    assert client.get(f"/api/orders/{order['reference']}").json()["reference"] == order["reference"]
    assert client.get("/api/products/1").json()["stock"] == product["stock"] - 2


def test_order_rejects_insufficient_stock_without_decrementing(client):
    product = client.get("/api/products/1").json()
    response = client.post("/api/orders", json=valid_order(product["id"], product["stock"] + 1))

    assert response.status_code == 409
    assert client.get("/api/products/1").json()["stock"] == product["stock"]


def test_order_does_not_accept_real_payment_method(client):
    payload = valid_order(1)
    payload["payment_method"] = "credit_card"

    assert client.post("/api/orders", json=payload).status_code == 422
