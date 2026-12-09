// Cart state. Logged-in users: cart lives in MongoDB (server is the source of truth).
// Guests: cart lives in localStorage and is merged into the server cart after login.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const GUEST_KEY = 'shop_guest_cart';
const MAX_QTY = 20;
const EMPTY = { items: [], subtotal: 0, total: 0, totalItems: 0 };

const readGuest = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const writeGuest = (items) => localStorage.setItem(GUEST_KEY, JSON.stringify(items));

// Guest items are only for DISPLAY. The server re-validates everything at merge/checkout time.
const guestView = (items) => {
  const subtotalCents = items.reduce((s, i) => s + Math.round(i.product.price * 100) * i.quantity, 0);
  return {
    items: items.map((i) => ({ ...i, lineTotal: (Math.round(i.product.price * 100) * i.quantity) / 100, available: i.product.stock >= i.quantity })),
    subtotal: subtotalCents / 100,
    total: subtotalCents / 100,
    totalItems: items.reduce((s, i) => s + i.quantity, 0),
  };
};

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);

  // Load the right cart whenever the user logs in or out.
  useEffect(() => {
    if (authLoading) return undefined;
    let cancelled = false;

    async function sync() {
      if (!user) {
        setCart(guestView(readGuest()));
        return;
      }
      setLoading(true);
      try {
        const guest = readGuest();
        let data;
        if (guest.length) {
          data = await api.mergeCart(guest.map((g) => ({ productId: g.itemId, quantity: g.quantity })));
          localStorage.removeItem(GUEST_KEY);
          (data.adjustments || []).forEach((m) => toast.info(m));
        } else {
          data = await api.getCart();
        }
        if (!cancelled) setCart(data);
      } catch (err) {
        if (!cancelled) toast.error(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    sync();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authLoading]);

  const refresh = useCallback(async () => {
    if (user) setCart(await api.getCart());
  }, [user]);

  const addItem = useCallback(async (product, quantity = 1) => {
    if (user) {
      setCart(await api.addCartItem(product.id, quantity));
      return;
    }
    const items = readGuest();
    const existing = items.find((i) => i.itemId === product.id);
    const newQty = (existing ? existing.quantity : 0) + quantity;
    if (product.stock < 1) throw new Error('This product is out of stock');
    if (newQty > Math.min(product.stock, MAX_QTY)) throw new Error(`Only ${Math.min(product.stock, MAX_QTY)} unit(s) can be added`);
    if (existing) existing.quantity = newQty;
    else items.push({ itemId: product.id, quantity, product: { id: product.id, name: product.name, price: product.price, image: product.image, stock: product.stock, category: product.category } });
    writeGuest(items);
    setCart(guestView(items));
  }, [user]);

  const updateQuantity = useCallback(async (itemId, quantity) => {
    if (user) {
      setCart(await api.updateCartItem(itemId, quantity));
      return;
    }
    const items = readGuest();
    const item = items.find((i) => i.itemId === itemId);
    if (!item) return;
    if (quantity > Math.min(item.product.stock, MAX_QTY)) throw new Error(`Only ${Math.min(item.product.stock, MAX_QTY)} unit(s) available`);
    item.quantity = quantity;
    writeGuest(items);
    setCart(guestView(items));
  }, [user]);

  const removeItem = useCallback(async (itemId) => {
    if (user) {
      setCart(await api.removeCartItem(itemId));
      return;
    }
    const items = readGuest().filter((i) => i.itemId !== itemId);
    writeGuest(items);
    setCart(guestView(items));
  }, [user]);

  const clearCart = useCallback(async () => {
    if (user) {
      setCart(await api.clearCart());
      return;
    }
    writeGuest([]);
    setCart(EMPTY);
  }, [user]);

  const value = useMemo(() => ({ cart, loading, addItem, updateQuantity, removeItem, clearCart, refresh }), [cart, loading, addItem, updateQuantity, removeItem, clearCart, refresh]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
