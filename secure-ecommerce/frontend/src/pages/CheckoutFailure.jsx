import { Link } from 'react-router-dom';

// Shown when the user cancels on Stripe's page. Nothing was charged and no stock was deducted.
export default function CheckoutFailure() {
  return (
    <div className="empty">
      <div className="big-icon bad" aria-hidden="true">✕</div>
      <h1>Checkout cancelled</h1>
      <p className="muted">No payment was taken and your items are still in your cart.</p>
      <div className="row gap center">
        <Link to="/checkout" className="btn btn-primary">Try again</Link>
        <Link to="/cart" className="btn btn-outline">Back to cart</Link>
      </div>
    </div>
  );
}
