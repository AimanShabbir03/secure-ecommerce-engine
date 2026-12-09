import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import SafeImage from '../components/SafeImage.jsx';
import QuantityControl from '../components/QuantityControl.jsx';
import { money } from '../utils/format.js';

export default function ProductDetails() {
  const { id } = useParams();
  const { addItem } = useCart();
  const toast = useToast();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setProduct(null);
    setError('');
    api.getProduct(id).then((d) => setProduct(d.product)).catch((e) => setError(e.status === 404 || e.status === 422 ? 'Product not found.' : e.message));
  }, [id]);

  if (error) return <div><p className="alert alert-error" role="alert">{error}</p><Link to="/products">← Back to products</Link></div>;
  if (!product) return <Loader />;

  const maxQty = Math.min(product.stock, 20);
  const outOfStock = product.stock < 1;

  const handleAdd = async () => {
    setBusy(true);
    try {
      await addItem(product, quantity);
      toast.success(`${quantity} × ${product.name} added to cart`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link to="/products">← Back to products</Link>
      <div className="details">
        <SafeImage src={product.image} alt={product.name} className="details-img" />
        <div>
          <span className="tag">{product.category}</span>
          <h1>{product.name}</h1>
          <p className="price price-lg">{money(product.price)}</p>
          <p>{product.description}</p>
          <p className={outOfStock ? 'badge badge-red' : product.stock <= 5 ? 'badge badge-amber' : 'badge badge-green'}>
            {outOfStock ? 'Out of stock' : `${product.stock} available`}
          </p>
          {!outOfStock && (
            <div className="row gap">
              <QuantityControl value={quantity} max={maxQty} onChange={setQuantity} />
              <button className="btn btn-primary" onClick={handleAdd} disabled={busy}>{busy ? 'Adding...' : 'Add to Cart'}</button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
