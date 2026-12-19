import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path


DEFAULT_DATABASE_PATH = Path(__file__).resolve().parents[1] / "store.sqlite3"


def database_path():
    return Path(os.environ.get("STORE_DATABASE_PATH", str(DEFAULT_DATABASE_PATH)))


@contextmanager
def connection():
    db = sqlite3.connect(database_path(), timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def initialize_database():
    database_path().parent.mkdir(parents=True, exist_ok=True)
    products = [
        ("Everyday Ceramic Mug", "A quietly beautiful stoneware mug with a comfortable handle and a soft matte glaze.", "Home", 2400, 36, "☕", "#f0e2d4"),
        ("Arc Wireless Headphones", "Comfortable over-ear listening with rich sound and a clean, minimal silhouette.", "Electronics", 8900, 18, "🎧", "#dce7ed"),
        ("Linen Market Tote", "A roomy, durable everyday tote made for errands, books, and weekend wandering.", "Accessories", 3200, 42, "👜", "#eadfd1"),
        ("Glow Desk Lamp", "A warm, adjustable glow and a compact footprint for focused evenings at your desk.", "Home", 6400, 15, "💡", "#e7e5d7"),
        ("Pocket Journal Set", "Three lay-flat notebooks with smooth recycled pages for all the ideas worth keeping.", "Accessories", 1800, 60, "📔", "#e9d8d0"),
        ("Calm Essential Oil Set", "A considered trio of botanical aromas for a slower start or a gentler evening.", "Wellness", 4100, 24, "🌿", "#dce6da"),
        ("Arc Bluetooth Speaker", "A small, room-filling speaker with simple controls and a soft-touch finish.", "Electronics", 7200, 20, "🔊", "#d9e3e7"),
        ("Cloud Knit Throw", "A soft, lightweight layer in a timeless weave, made for slow Sunday mornings.", "Home", 7800, 12, "🧶", "#e7dfeb"),
    ]

    with connection() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
                stock INTEGER NOT NULL CHECK (stock >= 0),
                emoji TEXT NOT NULL,
                color TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                reference TEXT NOT NULL UNIQUE,
                customer_name TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT NOT NULL,
                address TEXT NOT NULL,
                city TEXT NOT NULL,
                postal_code TEXT NOT NULL,
                delivery_method TEXT NOT NULL,
                payment_status TEXT NOT NULL,
                delivery_status TEXT NOT NULL,
                subtotal_cents INTEGER NOT NULL,
                delivery_cents INTEGER NOT NULL,
                total_cents INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT NOT NULL REFERENCES orders(id),
                product_id INTEGER NOT NULL,
                product_name TEXT NOT NULL,
                quantity INTEGER NOT NULL CHECK (quantity > 0),
                unit_price_cents INTEGER NOT NULL
            );
            """
        )
        count = db.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        if count == 0:
            db.executemany(
                """
                INSERT INTO products
                    (name, description, category, price_cents, stock, emoji, color)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                products,
            )
        db.commit()
