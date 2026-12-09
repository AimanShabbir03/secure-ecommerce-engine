import { useState } from 'react';
import { Link } from 'react-router-dom';
import SafeImage from './SafeImage.jsx';
import { money } from '../utils/format.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const outOfStock = product.stock < 1;

  const handleAdd = async () => {
    setBusy(true);
    try {
      await addItem(product, 1);
      toast.success(`${product.name} added to cart`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card product-card">
      <Link to={`/products/${product.id}`} aria-label={`View ${product.name}`}>
        <SafeImage src={product.image} alt={product.name} className="product-img" />
      </Link>
      <div className="card-body">
        <span className="tag">{product.category}</span>
        <h3 className="product-title"><Link to={`/products/${product.id}`}>{product.name}</Link></h3>
        <p className="muted clamp">{product.description}</p>
        <div className="row between">
          <strong className="price">{money(product.price)}</strong>
          <span className={outOfStock ? 'badge badge-red' : product.stock <= 5 ? 'badge badge-amber' : 'badge badge-green'}>
            {outOfStock ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : `${product.stock} in stock`}
          </span>
        </div>
        <button className="btn btn-primary btn-block" onClick={handleAdd} disabled={outOfStock || busy}>
          {busy ? 'Adding...' : outOfStock ? 'Unavailable' : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
}
