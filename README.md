# Little Things — Demo Store

A small full-stack shopping journey built with React, FastAPI, and SQLite. It is a learning project: payment and delivery are simulated, and the checkout never asks for card details or contacts a payment provider or courier.

## Run locally

### Backend

Use Python 3.10 or newer.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API starts at `http://localhost:8000`; interactive API documentation is at `http://localhost:8000/docs`. SQLite data is stored in `backend/store.sqlite3` and the starter products are added automatically.

### Frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Set `VITE_API_URL` if the API is hosted at a different origin.

If checkout reports that the store API is unavailable, keep the backend terminal running and confirm `http://localhost:8000/api/health` returns `{"status":"ok"}`. Then refresh the storefront and retry.

## Run backend tests

```powershell
cd backend
pip install -r requirements-dev.txt
python -m pytest
```

## API overview

- `GET /api/products?q=&category=` — search and filter the catalog
- `GET /api/products/{id}` — product details
- `GET /api/categories` — available category filters
- `POST /api/orders` — validate stock, calculate totals, and save a demo order
- `GET /api/orders/{reference}` — retrieve a saved confirmation
- `GET /api/health` — API health check

The browser cart is stored in local storage. Product prices and available stock are checked again by the API when an order is submitted. Standard delivery costs $6 for orders below $75 and is free above that; the express option is a free mock option.

## Project layout

```text
backend/
  app/
    database.py    SQLite schema and sample catalog
    main.py        API routes and order workflow
    schemas.py     Request validation
frontend/
  src/
    App.jsx        Catalog, cart, checkout, and confirmation journey
    main.jsx       React entry point
    styles.css     Responsive storefront styles
```
