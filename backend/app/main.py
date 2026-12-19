import re
import uuid
from collections import defaultdict
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .database import connection, initialize_database
from .schemas import OrderCreate


@asynccontextmanager
async def lifespan(_app: FastAPI):
    initialize_database()
    yield


app = FastAPI(title="Little Things Store API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
def product_view(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"],
        "category": row["category"],
        "price_cents": row["price_cents"],
        "stock": row["stock"],
        "emoji": row["emoji"],
        "color": row["color"],
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/categories")
def categories():
    with connection() as db:
        rows = db.execute(
            "SELECT DISTINCT category FROM products ORDER BY category"
        ).fetchall()
    return [row["category"] for row in rows]


@app.get("/api/products")
def list_products(
    q: str = Query(default="", max_length=100),
    category: str = Query(default="", max_length=60),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
):
    clauses = []
    values = []
    if q.strip():
        clauses.append("(name LIKE ? OR description LIKE ?)")
        search = f"%{q.strip()}%"
        values.extend((search, search))
    if category:
        clauses.append("category = ?")
        values.append(category)
    if min_price is not None:
        clauses.append("price_cents >= ?")
        values.append(min_price)
    if max_price is not None:
        clauses.append("price_cents <= ?")
        values.append(max_price)

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with connection() as db:
        rows = db.execute(
            f"SELECT * FROM products {where} ORDER BY id", values
        ).fetchall()
    return [product_view(row) for row in rows]


@app.get("/api/products/{product_id}")
def get_product(product_id: int):
    with connection() as db:
        row = db.execute(
            "SELECT * FROM products WHERE id = ?", (product_id,)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product_view(row)


def order_view(db, order_row):
    items = db.execute(
        """
        SELECT product_id, product_name, quantity, unit_price_cents
        FROM order_items WHERE order_id = ? ORDER BY id
        """,
        (order_row["id"],),
    ).fetchall()
    return {
        "reference": order_row["reference"],
        "customer_name": order_row["customer_name"],
        "email": order_row["email"],
        "phone": order_row["phone"],
        "address": order_row["address"],
        "city": order_row["city"],
        "postal_code": order_row["postal_code"],
        "delivery_method": order_row["delivery_method"],
        "payment_status": order_row["payment_status"],
        "delivery_status": order_row["delivery_status"],
        "subtotal_cents": order_row["subtotal_cents"],
        "delivery_cents": order_row["delivery_cents"],
        "total_cents": order_row["total_cents"],
        "created_at": order_row["created_at"],
        "items": [
            {
                "product_id": item["product_id"],
                "product_name": item["product_name"],
                "quantity": item["quantity"],
                "unit_price_cents": item["unit_price_cents"],
            }
            for item in items
        ],
    }


@app.post("/api/orders", status_code=201)
def create_order(order: OrderCreate):
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", order.email):
        raise HTTPException(status_code=422, detail="Enter a valid email address")
    phone_digits = re.sub(r"\D", "", order.phone)
    if not 7 <= len(phone_digits) <= 15:
        raise HTTPException(status_code=422, detail="Enter a valid phone number")

    quantities = defaultdict(int)
    for item in order.items:
        quantities[item.product_id] += item.quantity
        if quantities[item.product_id] > 99:
            raise HTTPException(status_code=422, detail="Quantity per item cannot exceed 99")

    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        placeholders = ",".join("?" for _ in quantities)
        product_rows = db.execute(
            f"SELECT * FROM products WHERE id IN ({placeholders})",
            tuple(quantities.keys()),
        ).fetchall()
        products = {row["id"]: row for row in product_rows}
        if len(products) != len(quantities):
            raise HTTPException(status_code=400, detail="One or more products are unavailable")
        for product_id, quantity in quantities.items():
            if products[product_id]["stock"] < quantity:
                raise HTTPException(
                    status_code=409,
                    detail=f"Not enough stock for {products[product_id]['name']}",
                )

        subtotal = sum(
            products[product_id]["price_cents"] * quantity
            for product_id, quantity in quantities.items()
        )
        delivery = 0 if order.delivery_method == "express" else (0 if subtotal >= 7500 else 600)
        order_id = str(uuid.uuid4())
        reference = f"LT-{uuid.uuid4().hex[:8].upper()}"
        db.execute(
            """
            INSERT INTO orders (
                id, reference, customer_name, email, phone, address, city,
                postal_code, delivery_method, payment_status, delivery_status,
                subtotal_cents, delivery_cents, total_cents
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                order_id,
                reference,
                order.customer_name.strip(),
                order.email.strip(),
                order.phone.strip(),
                order.address.strip(),
                order.city.strip(),
                order.postal_code.strip(),
                order.delivery_method,
                "Demo only — no payment collected",
                "Preparing your mock delivery",
                subtotal,
                delivery,
                subtotal + delivery,
            ),
        )
        for product_id, quantity in quantities.items():
            product = products[product_id]
            db.execute(
                """
                INSERT INTO order_items
                    (order_id, product_id, product_name, quantity, unit_price_cents)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    order_id,
                    product_id,
                    product["name"],
                    quantity,
                    product["price_cents"],
                ),
            )
            db.execute(
                "UPDATE products SET stock = stock - ? WHERE id = ?",
                (quantity, product_id),
            )
        db.commit()
        saved = db.execute(
            "SELECT * FROM orders WHERE id = ?", (order_id,)
        ).fetchone()
        return order_view(db, saved)


@app.get("/api/orders/{reference}")
def get_order(reference: str):
    with connection() as db:
        row = db.execute(
            "SELECT * FROM orders WHERE reference = ?", (reference.upper(),)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Order not found")
        return order_view(db, row)
