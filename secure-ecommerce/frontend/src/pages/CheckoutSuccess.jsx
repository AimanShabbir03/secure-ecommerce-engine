import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useCart } from '../context/CartContext.jsx';
import Loader from '../components/Loader.jsx';
import { money } from '../utils/format.js';

// The redirect from Stripe is NOT proof of payment. This page polls the backend, which only
// reports "paid" after the signed webhook has been verified.
export default function CheckoutSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  const { refresh } = useCart();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [timedOut, setTimedOut] = useState(false);
  const tries = useRef(0);

  useEffect(() => {
    if (!sessionId) { setError('Missing payment session.'); return undefined; }
    let stop = false;
    let timer;

    const poll = async () => {
      try {
        const data = await api.getOrderBySession(sessionId);
        if (stop) return;
        setOrder(data.order);
        if (data.order.paymentStatus !== 'pending') { refresh().catch(() => {}); return; }
      } catch (err) {
        if (!stop && err.status !== 404) { setError(err.message); return; }
      }
      tries.current += 1;
      if (tries.current >= 20) { setTimedOut(true); return; }
      timer = setTimeout(poll, 2000);
    };
    poll();
    return () => { stop = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  if (error) return <div className="empty"><h1>Something went wrong</h1><p className="alert alert-error" role="alert">{error}</p><Link to="/account" className="btn btn-primary">Go to my orders</Link></div>;

  if (!order || order.paymentStatus === 'pending') {
    return timedOut ? (
      <div className="empty">
        <h1>Payment is still being confirmed</h1>
        <p className="muted">This can take a moment. Check your order history shortly - your order will appear as paid once Stripe confirms it.</p>
        <Link to="/account" className="btn btn-primary">View my orders</Link>
      </div>
    ) : <Loader label="Confirming your payment with Stripe..." />;
  }

  if (order.paymentStatus === 'paid') {
    return (
      <div className="empty">
        <div className="big-icon ok" aria-hidden="true">✓</div>
        <h1>Thank you! Payment confirmed</h1>
        <p>Order <code>#{order.id.slice(-8).toUpperCase()}</code> · Total <strong>{money(order.totalAmount)}</strong></p>
        <p className="muted">A confirmation is available in your order history.</p>
        <div className="row gap center"><Link to={`/orders/${order.id}`} className="btn btn-primary">View order</Link><Link to="/products" className="btn btn-outline">Continue shopping</Link></div>
      </div>
    );
  }

  return (
    <div className="empty">
      <div className="big-icon bad" aria-hidden="true">!</div>
      <h1>{order.paymentStatus === 'refunded' ? 'Order could not be completed' : 'Payment was not completed'}</h1>
      <p className="alert alert-error">{order.note || 'Your payment did not go through.'}</p>
      <Link to="/cart" className="btn btn-primary">Back to cart</Link>
    </div>
  );
}
