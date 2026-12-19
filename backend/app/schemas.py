from typing import Literal

from pydantic import BaseModel, Field


class CartItemInput(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=99)


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=254)
    phone: str = Field(min_length=7, max_length=30)
    address: str = Field(min_length=5, max_length=200)
    city: str = Field(min_length=2, max_length=100)
    postal_code: str = Field(min_length=3, max_length=20)
    delivery_method: Literal["standard", "express"]
    payment_method: Literal["mock_on_delivery"]
    items: list[CartItemInput] = Field(min_length=1, max_length=50)
