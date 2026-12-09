import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import Loader from '../components/Loader.jsx';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page')) || 1;

  const [search, setSearch] = useState(q); // text box value (debounced into the URL)
  const [data, setData] = useState({ products: [], pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '1', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  useEffect(() => { api.getCategories().then((d) => setCategories(d.categories)).catch(() => {}); }, []);

  // Debounce typing so we do not call the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => { if (search !== q) update({ q: search }); }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.getProducts({ q, category, sort, page, limit: 8 })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [q, category, sort, page]);

  return (
    <>
      <h1>Products</h1>
      <div className="filters" role="search">
        <label className="sr-only" htmlFor="search">Search products</label>
        <input id="search" type="search" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="sr-only" htmlFor="category">Category</label>
        <select id="category" value={category} onChange={(e) => update({ category: e.target.value })}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="sr-only" htmlFor="sort">Sort by</label>
        <select id="sort" value={sort} onChange={(e) => update({ sort: e.target.value })}>
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="name">Name A-Z</option>
        </select>
      </div>

      {loading && <Loader label="Loading products..." />}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {!loading && !error && data.products.length === 0 && <p className="muted">No products match your filters.</p>}

      <div className="grid">{data.products.map((p) => <ProductCard key={p.id} product={p} />)}</div>

      {data.pages > 1 && (
        <nav className="pagination" aria-label="Pagination">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>← Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => update({ page: String(page + 1) })}>Next →</button>
        </nav>
      )}
    </>
  );
}
