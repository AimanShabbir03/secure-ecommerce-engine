import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { money } from '../utils/format.js';

const EMPTY = { name: '', description: '', price: '', image: '', category: '', stock: '' };

// Admin dashboard: create, update and delete products. The API enforces the admin role too.
export default function Admin() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.getProducts({ limit: 50, sort: 'name' });
      setProducts(d.products);
    } catch (err) { toast.error(err.message); } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const reset = () => { setForm(EMPTY); setEditingId(null); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const payload = { ...form, price: Number(form.price), stock: Number(form.stock) };
    try {
      if (editingId) await api.updateProduct(editingId, payload);
      else await api.createProduct(payload);
      toast.success(editingId ? 'Product updated' : 'Product created');
      reset();
      await load();
    } catch (err) {
      toast.error(err.errors?.map((x) => x.message).join('. ') || err.message);
    } finally { setBusy(false); }
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setForm({ name: p.name, description: p.description, price: p.price, image: p.image, category: p.category, stock: p.stock });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try { await api.deleteProduct(p.id); toast.success('Product deleted'); await load(); } catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <h1>Admin: Products</h1>
      <form className="card form-card" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit product' : 'Add new product'}</h2>
        <div className="two-col">
          <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" value={form.name} onChange={onChange} required minLength={2} /></div>
          <div className="field"><label htmlFor="category">Category</label><input id="category" name="category" value={form.category} onChange={onChange} required minLength={2} /></div>
        </div>
        <div className="field"><label htmlFor="description">Description</label><textarea id="description" name="description" rows={3} value={form.description} onChange={onChange} required /></div>
        <div className="two-col">
          <div className="field"><label htmlFor="price">Price</label><input id="price" name="price" type="number" step="0.01" min="0.01" value={form.price} onChange={onChange} required /></div>
          <div className="field"><label htmlFor="stock">Stock</label><input id="stock" name="stock" type="number" step="1" min="0" value={form.stock} onChange={onChange} required /></div>
        </div>
        <div className="field"><label htmlFor="image">Image URL</label><input id="image" name="image" type="url" value={form.image} onChange={onChange} required placeholder="https://..." /></div>
        <div className="row gap">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : editingId ? 'Update product' : 'Create product'}</button>
          {editingId && <button type="button" className="btn btn-outline" onClick={reset}>Cancel edit</button>}
        </div>
      </form>

      {loading ? <Loader /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td data-label="Name">{p.name}</td><td data-label="Category">{p.category}</td><td data-label="Price">{money(p.price)}</td><td data-label="Stock">{p.stock}</td>
                  <td className="row gap"><button className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>Edit</button><button className="btn btn-danger btn-sm" onClick={() => handleDelete(p)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
