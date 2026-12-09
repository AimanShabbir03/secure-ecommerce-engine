import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const { cart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const handleLogout = () => {
    logout();
    close();
    toast.info('You have been logged out');
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Link to="/" className="logo" onClick={close}>🛍️ Shop<span>Sphere</span></Link>

        <button className="nav-toggle" aria-label="Toggle navigation menu" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen((o) => !o)}>
          {open ? '✕' : '☰'}
        </button>

        <nav id="main-nav" className={`nav-links ${open ? 'open' : ''}`} aria-label="Main navigation">
          <NavLink to="/" end onClick={close}>Home</NavLink>
          <NavLink to="/products" onClick={close}>Products</NavLink>
          <NavLink to="/cart" onClick={close}>
            Cart {cart.totalItems > 0 && <span className="cart-count" aria-label={`${cart.totalItems} items in cart`}>{cart.totalItems}</span>}
          </NavLink>
          {user ? (
            <>
              {isAdmin && <NavLink to="/admin" onClick={close}>Admin</NavLink>}
              <NavLink to="/account" onClick={close}>{user.name.split(' ')[0]}</NavLink>
              <button className="btn btn-outline btn-sm" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={close}>Login</NavLink>
              <NavLink to="/register" className="btn btn-primary btn-sm" onClick={close}>Register</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
