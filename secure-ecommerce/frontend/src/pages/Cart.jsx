import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import SafeImage from '../components/SafeImage.jsx';
import QuantityControl from '../components/QuantityControl.jsx';
import { money } from '../utils/format.js';

export default function Cart() {
  const { cart, loading, updateQuantity, removeItem, clearCart } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);

  const run = async (id, fn) => {
    setBusyId(id);
    try { await fn(); } catch (err) { toast.error(err.message); } finally { setBusyId(null); }
  };

  const handleCheckout = () => {
    if (!user) {
      toast.info('Please log in to continue to checkout. Your cart will be kept.');
      navigate('/login', { state: { from: '/checkout' } });
      return;
    }
    navigate('/checkout');
  };

  if (loading) return <Loader label="Loading your cart..." />;

  if (cart.items.length === 0) {
    return (
      <div className="empty">
        <h1>Your cart is empty</h1>
        <p className="muted">Looks like you have not added anything yet.</p>
        <Link to="/products" className="btn btn-primary">Browse products</Link>
      </div>
    );
  }

  const hasUnavailable = cart.items.some((i) => !i.available);

  return (
    <>
      <h1>Shopping Cart</h1>
      <div className="cart-layout">
        <ul className="cart-list">
          {cart.items.map((item) => (
            <li key={item.itemId} className="cart-item">
              <SafeImage src={item.product.image} alt={item.product.name} className="cart-img" />
              <div className="cart-info">
                <Link to={`/products/${item.product.id}`}><strong>{item.product.name}</strong></Link>
                <span className="muted">{money(item.product.price)} each</span>
                {!item.available && <span className="badge badge-red">Only {item.product.stock} in stock - reduce quantity</span>}
              </div>
              <QuantityControl value={item.quantity} max={Math.max(1, Math.min(item.product.stock, 20))} disabled={busyId === item.itemId}
                onChange={(q) => run(item.itemId, () => updateQuantity(item.itemId, q))} label={`Quantity of ${item.product.name}`} />
              <strong className="line-total">{money(item.lineTotal)}</strong>
              <button className="btn btn-danger btn-sm" disabled={busyId === item.itemId} onClick={() => run(item.itemId, () => removeItem(item.itemId))} aria-label={`Remove ${item.product.name}`}>Remove</button>
            </li>
          ))}
        </ul>

        <aside className="summary card">
          <h2>Order summary</h2>
          <div className="row between"><span>Items</span><span>{cart.totalItems}</span></div>
          <div className="row between"><span>Subtotal</span><span>{money(cart.subtotal)}</span></div>
          <div className="row between total"><span>Total</span><strong>{money(cart.total)}</strong></div>
          <p className="muted small">Final prices are verified by the server at checkout.</p>
          <button className="btn btn-primary btn-block" onClick={handleCheckout} disabled={hasUnavailable}>Proceed to Checkout</button>
          <button className="btn btn-outline btn-block" onClick={() => run('clear', clearCart)} disabled={busyId === 'clear'}>Clear cart</button>
        </aside>
      </div>
    </>
  );
}
