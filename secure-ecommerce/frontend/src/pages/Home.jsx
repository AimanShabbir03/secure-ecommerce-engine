import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import Loader from '../components/Loader.jsx';

const ICONS = { Electronics: '🎧', Clothing: '👕', 'Home & Kitchen': '🏠', 'Books & Stationery': '📚' };

export default function Home() {
  const [featured, setFeatured] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.getProducts({ limit: 4, sort: 'newest', inStock: 'true' }), api.getCategories()])
      .then(([p, c]) => { setFeatured(p.products); setCategories(c.categories); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="hero">
        <div>
          <h1>Quality products, delivered securely.</h1>
          <p>Discover electronics, fashion and home essentials. Safe checkout powered by Stripe.</p>
          <Link to="/products" className="btn btn-primary btn-lg">Shop Now</Link>
        </div>
        <div className="hero-art" aria-hidden="true">🛒</div>
      </section>

      <section aria-labelledby="cat-h">
        <h2 id="cat-h">Shop by category</h2>
        <div className="category-grid">
          {categories.map((c) => (
            <Link key={c} to={`/products?category=${encodeURIComponent(c)}`} className="category-card">
              <span className="category-icon" aria-hidden="true">{ICONS[c] || '🛍️'}</span>
              {c}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="feat-h">
        <div className="row between"><h2 id="feat-h">Featured products</h2><Link to="/products">View all →</Link></div>
        {loading && <Loader />}
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <div className="grid">{featured.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </section>
    </>
  );
}
