import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Heart,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const FREE_DELIVERY_CENTS = 7500;

async function api(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json", ...options?.headers },
      ...options,
    });
  } catch (cause) {
    if (cause instanceof TypeError) {
      throw new Error("The store API is unavailable. Start the backend from ecommerce-app/backend with `py -m uvicorn app.main:app --reload`, then try again.");
    }
    throw cause;
  }
  let data;
  try {
    data = await response.json();
  } catch {
    if (response.ok) throw new Error("The server returned an invalid response.");
    data = {};
  }
  if (!response.ok) {
    throw new Error(data.detail || "Something went wrong. Please try again.");
  }
  return data;
}

function money(cents) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function ProductTile({ product, onOpen, onAdd }) {
  return (
    <article className="product-card">
      <div
        className="product-art"
        style={{ "--art-color": product.color }}
      >
        <button className="art-open" onClick={() => onOpen(product)} aria-label={`View ${product.name}`}>
          <span className="product-emoji" aria-hidden="true">{product.emoji}</span>
          <span className="quick-view">Quick view <ArrowRight size={14} /></span>
        </button>
        <button
          className="favorite-button"
          aria-label={`Add ${product.name} to favorites`}
          onClick={(event) => {
            event.stopPropagation();
            event.currentTarget.classList.toggle("is-favorite");
          }}
        >
          <Heart size={17} />
        </button>
      </div>
      <div className="product-meta">
        <div>
          <span className="eyebrow">{product.category}</span>
          <button className="product-name" onClick={() => onOpen(product)}>{product.name}</button>
        </div>
        <span className="product-price">{money(product.price_cents)}</span>
      </div>
      <button
        className="add-button"
        onClick={() => onAdd(product)}
        disabled={product.stock < 1}
      >
        {product.stock < 1 ? "Sold out" : <><Plus size={15} /> Add to bag</>}
      </button>
    </article>
  );
}

function ProductDialog({ product, onClose, onAdd }) {
  if (!product) return null;
  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="product-dialog" role="dialog" aria-modal="true" aria-label={product.name}>
        <button className="icon-button dialog-close" onClick={onClose} aria-label="Close product details"><X /></button>
        <div className="dialog-art" style={{ "--art-color": product.color }}>
          <span aria-hidden="true">{product.emoji}</span>
          <i className="art-sparkle sparkle-one">✳</i>
          <i className="art-sparkle sparkle-two">✦</i>
        </div>
        <div className="dialog-copy">
          <span className="eyebrow">{product.category} · Thoughtfully chosen</span>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
          <strong className="dialog-price">{money(product.price_cents)}</strong>
          <p className="stock-note">{product.stock > 0 ? `${product.stock} lovely ones left` : "Currently out of stock"}</p>
          <button className="button button-dark full-button" onClick={() => onAdd(product)} disabled={product.stock < 1}>
            <ShoppingBag size={17} /> Add to bag
          </button>
        </div>
      </section>
    </div>
  );
}

function CartPanel({ cart, onClose, onQuantity, onRemove, onCheckout }) {
  const items = Object.values(cart);
  const subtotal = items.reduce((sum, item) => sum + item.price_cents * item.quantity, 0);
  const remaining = Math.max(0, FREE_DELIVERY_CENTS - subtotal);

  return (
    <div className="overlay cart-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="cart-panel" aria-label="Shopping bag">
        <div className="cart-heading">
          <div><span className="eyebrow">YOUR LITTLE FINDS</span><h2>Your bag <span>({items.length})</span></h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close bag"><X /></button>
        </div>
        {remaining > 0 && items.length > 0 && (
          <div className="delivery-progress">
            <p>Add <strong>{money(remaining)}</strong> for complimentary delivery</p>
            <div className="progress-track"><span style={{ width: `${Math.min(100, (subtotal / FREE_DELIVERY_CENTS) * 100)}%` }} /></div>
          </div>
        )}
        {items.length === 0 ? (
          <div className="empty-cart">
            <span className="empty-bag-icon"><ShoppingBag /></span>
            <h3>Your bag is taking a breather</h3>
            <p>Find something lovely to bring home.</p>
            <button className="button button-dark" onClick={onClose}>Explore the shop <ArrowRight size={16} /></button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {items.map((item) => (
                <div className="cart-item" key={item.id}>
                  <div className="cart-item-art" style={{ "--art-color": item.color }}>{item.emoji}</div>
                  <div className="cart-item-info">
                    <span className="eyebrow">{item.category}</span>
                    <strong>{item.name}</strong>
                    <span>{money(item.price_cents)}</span>
                    <div className="quantity-control">
                      <button onClick={() => onQuantity(item.id, item.quantity - 1)} aria-label={`Decrease ${item.name} quantity`}><Minus size={13} /></button>
                      <span>{item.quantity}</span>
                      <button onClick={() => onQuantity(item.id, item.quantity + 1)} aria-label={`Increase ${item.name} quantity`}><Plus size={13} /></button>
                    </div>
                  </div>
                  <button className="remove-item" onClick={() => onRemove(item.id)} aria-label={`Remove ${item.name}`}><X size={15} /></button>
                </div>
              ))}
            </div>
            <div className="cart-summary">
              <div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
              <div><span>Delivery</span><strong>{subtotal >= FREE_DELIVERY_CENTS ? "Complimentary" : "Calculated next"}</strong></div>
              <p>Taxes, if applicable, are included at checkout.</p>
              <button className="button button-dark full-button" onClick={onCheckout}>Continue to checkout <ArrowRight size={16} /></button>
              <button className="text-button centered" onClick={onClose}><ArrowLeft size={14} /> Keep looking</button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Checkout({ cart, onBack, onComplete, submitting, error }) {
  const items = Object.values(cart);
  const subtotal = items.reduce((sum, item) => sum + item.price_cents * item.quantity, 0);
  const [deliveryMethod, setDeliveryMethod] = useState("standard");
  const delivery = deliveryMethod === "express" ? 0 : (subtotal >= FREE_DELIVERY_CENTS ? 0 : 600);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onComplete({
      customer_name: form.get("customer_name").trim(),
      email: form.get("email").trim(),
      phone: form.get("phone").trim(),
      address: form.get("address").trim(),
      city: form.get("city").trim(),
      postal_code: form.get("postal_code").trim(),
      delivery_method: deliveryMethod,
      payment_method: "mock_on_delivery",
      items: items.map((item) => ({ product_id: item.id, quantity: item.quantity })),
    });
  }

  return (
    <main className="checkout-page page-width">
      <button className="text-button back-link" onClick={onBack}><ArrowLeft size={15} /> Back to your bag</button>
      <div className="checkout-layout">
        <section>
          <div className="checkout-title"><span className="eyebrow">ALMOST YOURS</span><h1>A few details<br />then it’s on its way.</h1></div>
          <form className="checkout-form" onSubmit={submit}>
            <div className="form-section-title"><span>01</span><h2>Contact details</h2></div>
            <label>Full name<input name="customer_name" autoComplete="name" required minLength="2" maxLength="100" placeholder="Your name" /></label>
            <div className="form-row">
              <label>Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
              <label>Phone number<input name="phone" type="tel" autoComplete="tel" required minLength="7" placeholder="+1 (555) 000-0000" /></label>
            </div>
            <div className="form-section-title address-title"><span>02</span><h2>Delivery address</h2></div>
            <label>Street address<input name="address" autoComplete="street-address" required minLength="5" placeholder="House number and street" /></label>
            <div className="form-row">
              <label>City<input name="city" autoComplete="address-level2" required minLength="2" placeholder="City" /></label>
              <label>ZIP / postal code<input name="postal_code" autoComplete="postal-code" required minLength="3" placeholder="Postal code" /></label>
            </div>
            <div className="form-section-title address-title"><span>03</span><h2>Delivery & payment</h2></div>
            <div className="delivery-options">
              <label className={`delivery-option ${deliveryMethod === "standard" ? "selected" : ""}`}>
                <input type="radio" name="delivery" checked={deliveryMethod === "standard"} onChange={() => setDeliveryMethod("standard")} />
                <span className="radio-dot" /><span><strong>Standard delivery</strong><small>Arrives in 3–5 business days</small></span>
                <b>{subtotal >= FREE_DELIVERY_CENTS ? "Free" : money(600)}</b>
              </label>
              <label className={`delivery-option ${deliveryMethod === "express" ? "selected" : ""}`}>
                <input type="radio" name="delivery" checked={deliveryMethod === "express"} onChange={() => setDeliveryMethod("express")} />
                <span className="radio-dot" /><span><strong>Express delivery</strong><small>Arrives in 1–2 business days · Demo</small></span>
                <b>Free</b>
              </label>
            </div>
            <div className="mock-payment">
              <span className="mock-icon"><Check size={16} /></span>
              <div><strong>Pay on delivery · Demo only</strong><p>No payment is taken. This learning checkout does not collect card details or contact a payment provider.</p></div>
              <span className="demo-badge">MOCK</span>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-dark full-button place-order" type="submit" disabled={submitting}>
              {submitting ? "Placing your demo order…" : <>Place demo order <ArrowRight size={17} /></>}
            </button>
            <p className="secure-note"><Sparkles size={14} /> A little joy, delivered thoughtfully.</p>
          </form>
        </section>
        <aside className="order-summary">
          <span className="eyebrow">IN YOUR BAG</span>
          <h2>Order summary <span>({items.length})</span></h2>
          <div className="summary-items">
            {items.map((item) => <div className="summary-item" key={item.id}>
              <div className="summary-art" style={{ "--art-color": item.color }}>{item.emoji}<span>{item.quantity}</span></div>
              <div><strong>{item.name}</strong><small>{item.category}</small></div>
              <b>{money(item.price_cents * item.quantity)}</b>
            </div>)}
          </div>
          <div className="summary-totals">
            <div><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div><span>Delivery</span><span>{delivery === 0 ? "Free" : money(delivery)}</span></div>
            <div className="total-line"><strong>Total</strong><strong>{money(subtotal + delivery)}</strong></div>
          </div>
          <p className="summary-footnote"><Check size={14} /> Your order will be saved for this demo.</p>
        </aside>
      </div>
    </main>
  );
}

function Confirmation({ order, onShop }) {
  return (
    <main className="confirmation page-width">
      <div className="confirmation-card">
        <div className="success-mark"><Check size={28} /></div>
        <span className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</span>
        <h1>Thank you,<br />{order.customer_name.split(" ")[0]}.</h1>
        <p className="confirmation-intro">Your order is in our hands. We’ve saved it safely and it’s getting ready for its pretend journey.</p>
        <div className="order-reference"><span>DEMO ORDER REFERENCE</span><strong>{order.reference}</strong></div>
        <div className="status-grid">
          <div><span className="status-dot green" /><div><small>Payment</small><strong>{order.payment_status}</strong></div></div>
          <div><span className="status-dot gold" /><div><small>Delivery</small><strong>{order.delivery_status}</strong></div></div>
        </div>
        <div className="confirmation-details">
          <div><span>Delivering to</span><strong>{order.customer_name}<br />{order.address}<br />{order.city}, {order.postal_code}</strong></div>
          <div><span>Order total</span><strong>{money(order.total_cents)}</strong><small>{order.items.length} product{order.items.length === 1 ? "" : "s"}</small></div>
        </div>
        <button className="button button-dark full-button" onClick={onShop}>Back to the shop <ArrowRight size={16} /></button>
        <p className="mock-disclaimer">This is a demo order. No payment or real delivery has been arranged.</p>
      </div>
      <div className="confirmation-deco" aria-hidden="true">✳</div>
    </main>
  );
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All things");
  const [sort, setSort] = useState("featured");
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem("little-things-cart") || "{}"); }
    catch { return {}; }
  });
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orderError, setOrderError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api("/categories").then(setCategories).catch((cause) => setError(cause.message));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category !== "All things") params.set("category", category);
    api(`/products?${params}`).then((data) => {
      if (active) setProducts(data);
    }).catch((cause) => {
      if (active) setError(cause.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [query, category]);

  useEffect(() => {
    localStorage.setItem("little-things-cart", JSON.stringify(cart));
  }, [cart]);

  const sortedProducts = useMemo(() => {
    const copy = [...products];
    if (sort === "price-low") copy.sort((a, b) => a.price_cents - b.price_cents);
    if (sort === "price-high") copy.sort((a, b) => b.price_cents - a.price_cents);
    if (sort === "name") copy.sort((a, b) => a.name.localeCompare(b.name));
    return copy;
  }, [products, sort]);
  const cartCount = Object.values(cart).reduce((sum, item) => sum + item.quantity, 0);

  function addToCart(product) {
    setCart((current) => {
      const currentQuantity = current[product.id]?.quantity || 0;
      if (currentQuantity >= product.stock) return current;
      return {
        ...current,
        [product.id]: { ...product, quantity: currentQuantity + 1 },
      };
    });
    setSelectedProduct(null);
    setCartOpen(true);
  }

  function updateQuantity(id, quantity) {
    setCart((current) => {
      if (quantity < 1) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      const product = products.find((entry) => entry.id === Number(id)) || current[id];
      return { ...current, [id]: { ...current[id], quantity: Math.min(quantity, product.stock) } };
    });
  }

  async function placeOrder(payload) {
    setSubmitting(true);
    setOrderError("");
    try {
      const savedOrder = await api("/orders", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setOrder(savedOrder);
      setCart({});
      setCheckout(false);
    } catch (cause) {
      setOrderError(cause.message);
    } finally {
      setSubmitting(false);
    }
  }

  function goToShop() {
    setOrder(null);
    setCheckout(false);
    setCartOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (order) return <Confirmation order={order} onShop={goToShop} />;
  if (checkout) return (
    <div className="app-shell">
      <Header cartCount={cartCount} onCart={() => { setCheckout(false); setCartOpen(true); }} onShop={goToShop} />
      <Checkout cart={cart} onBack={() => { setCheckout(false); setCartOpen(true); }} onComplete={placeOrder} submitting={submitting} error={orderError} />
    </div>
  );

  return (
    <div className="app-shell">
      <div className="announcement"><Sparkles size={13} /> A slower, lovelier kind of shopping <span>Complimentary delivery over $75</span></div>
      <Header cartCount={cartCount} onCart={() => setCartOpen(true)} onShop={goToShop} />
      <main>
        <section className="hero page-width">
          <div className="hero-copy">
            <span className="eyebrow"><span className="tiny-sun">✳</span> THE EVERYDAY EDIT</span>
            <h1>Good things,<br /><em>for living well.</em></h1>
            <p>Thoughtful little finds that make the everyday feel a little more like something.</p>
            <button className="button button-dark" onClick={() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" })}>
              Find your little thing <ArrowDown size={16} />
            </button>
            <div className="hero-note"><span className="avatar-stack"><i>J</i><i>M</i><i>A</i></span><span>Loved by 2,400+ happy homes</span></div>
          </div>
          <div className="hero-art" aria-label="A curated collection of home goods">
            <div className="hero-art-circle" />
            <div className="hero-object hero-mug">☕</div>
            <div className="hero-object hero-flower">✿</div>
            <div className="hero-object hero-book">📔</div>
            <div className="hero-sticker">little<br />joys<br /><span>✳</span></div>
            <span className="hero-caption">MADE FOR YOUR EVERYDAY</span>
          </div>
          <div className="hero-index">01 <span /> 03</div>
        </section>

        <section className="shop-section page-width" id="shop">
          <div className="section-heading">
            <div><span className="eyebrow">A FEW THINGS WE LOVE</span><h2>Meet your new <em>favorites.</em></h2></div>
            <p>Useful, beautiful, and just a little bit special.</p>
          </div>
          <div className="shop-toolbar">
            <div className="category-list">
              {["All things", ...categories].map((item) => (
                <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>
              ))}
            </div>
            <div className="toolbar-right">
              <label className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find something…" aria-label="Search products" />{query && <button onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label>
              <label className="sort-box"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option></select><ChevronDown size={14} /></label>
            </div>
          </div>
          {error ? <div className="state-message error-state"><span>We couldn’t reach the shop just now.</span><p>{error} Make sure the API is running, then try again.</p></div> :
            loading ? <div className="loading-grid">{[1, 2, 3, 4].map((item) => <div className="skeleton-card" key={item}><div /><span /><i /></div>)}</div> :
              sortedProducts.length ? <div className="product-grid">{sortedProducts.map((product) => <ProductTile key={product.id} product={product} onOpen={setSelectedProduct} onAdd={addToCart} />)}</div> :
                <div className="state-message"><span>No little things found.</span><p>Try a different search or category.</p><button className="text-button" onClick={() => { setQuery(""); setCategory("All things"); }}>Clear filters <ArrowRight size={14} /></button></div>}
          <div className="shop-footnote"><span>Showing {sortedProducts.length} thoughtfully chosen things</span><span>Good things take time <i>✳</i></span></div>
        </section>
        <section className="promise-strip" id="our-way">
          <div><span>✳</span><strong>Thoughtfully picked</strong><small>Only things we'd bring home.</small></div>
          <div><span>♡</span><strong>Made for everyday</strong><small>Beautiful, useful, and lasting.</small></div>
          <div><span>↗</span><strong>A gentler footprint</strong><small>Small choices, considered well.</small></div>
        </section>
      </main>
      <footer className="site-footer page-width"><a className="wordmark" href="#" onClick={goToShop}>little<span>✳</span>things</a><p>A little more lovely, every day.</p><span>© 2025 Little Things · A demo shop</span></footer>
      {selectedProduct && <ProductDialog product={selectedProduct} onClose={() => setSelectedProduct(null)} onAdd={addToCart} />}
      {cartOpen && <CartPanel cart={cart} onClose={() => setCartOpen(false)} onQuantity={updateQuantity} onRemove={(id) => updateQuantity(id, 0)} onCheckout={() => { setCartOpen(false); setCheckout(true); }} />}
    </div>
  );
}

function Header({ cartCount, onCart, onShop }) {
  return (
    <header className="site-header page-width">
      <nav className="main-nav"><a href="#shop" onClick={onShop}>Shop all</a><a href="#our-way">Our way</a></nav>
      <a className="wordmark" href="#" onClick={onShop}>little<span>✳</span>things</a>
      <div className="header-actions"><a className="account-link" href="#our-way">A good day starts here</a><button className="bag-button" onClick={onCart} aria-label={`Open bag, ${cartCount} items`}><ShoppingBag size={18} /><span>Bag</span><b>{cartCount}</b></button></div>
    </header>
  );
}
