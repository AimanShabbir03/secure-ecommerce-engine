import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';
import { money, formatDate } from '../utils/format.js';

export const statusBadge = (s) => ({ paid: 'badge-green', pending: 'badge-amber', failed: 'badge-red', cancelled: 'badge-gray', refunded: 'badge-gray' }[s] || 'badge-gray');

export default function Account() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getMyOrders().then((d) => setOrders(d.orders)).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <h1>My Account</h1>
      <section className="card form-card" aria-labelledby="profile-h">
        <h2 id="profile-h">Profile</h2>
        <dl className="profile">
          <dt>Name</dt><dd>{user.name}</dd>
          <dt>Email</dt><dd>{user.email}</dd>
          <dt>Role</dt><dd style={{ textTransform: 'capitalize' }}>{user.role}</dd>
          <dt>Member since</dt><dd>{formatDate(user.createdAt)}</dd>
        </dl>
      </section>

      <h2>Order history</h2>
      {loading && <Loader />}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {!loading && !error && orders.length === 0 && <p className="muted">You have not placed any orders yet. <Link to="/products">Start shopping</Link></p>}
      {orders.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th /></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td data-label="Order">#{o.id.slice(-8).toUpperCase()}</td>
                  <td data-label="Date">{formatDate(o.createdAt)}</td>
                  <td data-label="Items">{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td data-label="Total">{money(o.totalAmount)}</td>
                  <td data-label="Payment"><span className={`badge ${statusBadge(o.paymentStatus)}`}>{o.paymentStatus}</span></td>
                  <td><Link to={`/orders/${o.id}`}>Details</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
