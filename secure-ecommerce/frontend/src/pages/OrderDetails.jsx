import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import Loader from '../components/Loader.jsx';
import SafeImage from '../components/SafeImage.jsx';
import { statusBadge } from './Account.jsx';
import { money, formatDate } from '../utils/format.js';

export default function OrderDetails() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getOrder(id).then((d) => setOrder(d.order)).catch((e) => setError(e.status === 404 || e.status === 422 ? 'Order not found.' : e.message));
  }, [id]);

  if (error) return <div><p className="alert alert-error" role="alert">{error}</p><Link to="/account">← My account</Link></div>;
  if (!order) return <Loader />;
  const a = order.shippingAddress;

  return (
    <>
      <Link to="/account">← My account</Link>
      <h1>Order #{order.id.slice(-8).toUpperCase()}</h1>
      <p>Placed {formatDate(order.createdAt)} · <span className={`badge ${statusBadge(order.paymentStatus)}`}>{order.paymentStatus}</span></p>
      {order.note && <p className="alert alert-error">{order.note}</p>}
      <ul className="cart-list">
        {order.items.map((i) => (
          <li key={i.product} className="cart-item">
            <SafeImage src={i.image} alt={i.name} className="cart-img" />
            <div className="cart-info"><strong>{i.name}</strong><span className="muted">{money(i.unitPrice)} × {i.quantity}</span></div>
            <strong className="line-total">{money(i.lineTotal)}</strong>
          </li>
        ))}
      </ul>
      <div className="two-col">
        <section className="card form-card"><h2>Shipping to</h2><p>{a.fullName}<br />{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{a.city}{a.state && `, ${a.state}`} {a.postalCode}<br />{a.country}{a.phone && <><br />{a.phone}</>}</p></section>
        <section className="card form-card"><h2>Total</h2><p className="price price-lg">{money(order.totalAmount)}</p></section>
      </div>
    </>
  );
}
