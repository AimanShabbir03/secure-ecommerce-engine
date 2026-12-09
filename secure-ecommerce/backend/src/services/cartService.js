// Cart helpers shared by the cart controller and the checkout flow.
import Cart from '../models/Cart.js';
import { toCents } from '../utils/money.js';

export const MAX_QTY_PER_ITEM = 20;

// Atomic upsert avoids creating two carts if two requests arrive at once.
export const getOrCreateCart = (userId) =>
  Cart.findOneAndUpdate({ user: userId }, { $setOnInsert: { user: userId, items: [] } }, { upsert: true, new: true });

// Builds the API representation of a cart. Prices come from the database every time.
export async function buildCartView(cart) {
  await cart.populate('items.product');

  // Remove items whose product was deleted by an admin.
  const validItems = cart.items.filter((i) => i.product);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  let subtotalCents = 0;
  let totalItems = 0;
  const items = validItems.map((item) => {
    const p = item.product;
    const lineCents = toCents(p.price) * item.quantity;
    subtotalCents += lineCents;
    totalItems += item.quantity;
    return {
      itemId: item._id,
      quantity: item.quantity,
      lineTotal: lineCents / 100,
      available: p.stock >= item.quantity, // false -> user must reduce quantity before checkout
      product: { id: p._id, name: p.name, price: p.price, image: p.image, category: p.category, stock: p.stock },
    };
  });

  return { items, subtotal: subtotalCents / 100, total: subtotalCents / 100, totalItems };
}
