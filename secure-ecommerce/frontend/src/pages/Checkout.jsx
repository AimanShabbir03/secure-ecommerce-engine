import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { money } from '../utils/format.js';

const validate = (f) => {
  const e = {};
  if (f.fullName.trim().length < 2) e.fullName = 'Enter your full name';
  if (f.line1.trim().length < 3) e.line1 = 'Enter your street address';
  if (f.city.trim().length < 2) e.city = 'Enter your city';
  if (f.postalCode.trim().length < 3) e.postalCode = 'Enter a valid postal code';
  if (!/^[A-Za-z]{2}$/.test(f.country.trim())) e.country = 'Use a 2-letter country code (e.g. PK, US)';
  if (f.phone && !/^[+\d][\d\s-]{5,19}$/.test(f.phone.trim())) e.phone = 'Enter a valid phone number';
  return e;
};

export default function Checkout() {
  const { user } = useAuth();
  const { cart, loading, refresh } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: user?.name || '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'PK', phone: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;

    setBusy(true);
    try {
      // The server recalculates all prices and verifies stock, then returns a Stripe-hosted payment URL.
      const data = await api.createCheckoutSession(form);
      window.location.assign(data.url);
    } catch (err) {
      toast.error(err.message);
      if (err.status === 409) { await refresh().catch(() => {}); navigate('/cart'); }
      setBusy(false);
    }
  };

  if (loading) return <Loader />;
  if (cart.items.length === 0) {
    return <div className="empty"><h1>Your cart is empty</h1><Link to="/products" className="btn btn-primary">Browse products</Link></div>;
  }

  const field = (name, label, props = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} value={form[name]} onChange={onChange} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-err` : undefined} {...props} />
      {errors[name] && <span id={`${name}-err`} className="field-error" role="alert">{errors[name]}</span>}
    </div>
  );

  return (
    <>
      <h1>Secure Checkout</h1>
      <div className="cart-layout">
        <form className="card form-card" onSubmit={handleSubmit} noValidate>
          <h2>Shipping information</h2>
          {field('fullName', 'Full name', { autoComplete: 'name' })}
          {field('line1', 'Address line 1', { autoComplete: 'address-line1' })}
          {field('line2', 'Address line 2 (optional)', { autoComplete: 'address-line2' })}
          <div className="two-col">
            {field('city', 'City', { autoComplete: 'address-level2' })}
            {field('state', 'State / Province (optional)', { autoComplete: 'address-level1' })}
          </div>
          <div className="two-col">
            {field('postalCode', 'Postal code', { autoComplete: 'postal-code' })}
            {field('country', 'Country (2-letter code)', { maxLength: 2, autoComplete: 'country' })}
          </div>
          {field('phone', 'Phone (optional)', { type: 'tel', autoComplete: 'tel' })}
          <p className="muted small">🔒 You will pay on Stripe's secure page. We never see or store your card details. <br />Test card: <code>4242 4242 4242 4242</code>, any future date, any CVC.</p>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Redirecting to Stripe...' : `Pay ${money(cart.total)}`}</button>
        </form>

        <aside className="summary card">
          <h2>Your order</h2>
          {cart.items.map((i) => (
            <div className="row between" key={i.itemId}><span>{i.product.name} × {i.quantity}</span><span>{money(i.lineTotal)}</span></div>
          ))}
          <div className="row between total"><span>Total</span><strong>{money(cart.total)}</strong></div>
        </aside>
      </div>
    </>
  );
}
