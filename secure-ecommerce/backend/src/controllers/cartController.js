import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getOrCreateCart, buildCartView, MAX_QTY_PER_ITEM } from '../services/cartService.js';

const respond = async (res, cart, status = 200, extra = {}) =>
  res.status(status).json({ success: true, data: { ...(await buildCartView(cart)), ...extra } });

export const getCart = asyncHandler(async (req, res) => {
  await respond(res, await getOrCreateCart(req.user._id));
});

export const addItem = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const quantity = req.body.quantity ?? 1;

  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, 'Product not found');
  if (product.stock < 1) throw new ApiError(409, `"${product.name}" is out of stock`);

  const cart = await getOrCreateCart(req.user._id);
  const existing = cart.items.find((i) => i.product.toString() === productId);
  const newQty = (existing ? existing.quantity : 0) + quantity;

  if (newQty > MAX_QTY_PER_ITEM) throw new ApiError(400, `You can buy at most ${MAX_QTY_PER_ITEM} units of one product`);
  if (newQty > product.stock) throw new ApiError(409, `Only ${product.stock} unit(s) of "${product.name}" available`);

  if (existing) existing.quantity = newQty;
  else cart.items.push({ product: product._id, quantity });
  await cart.save();
  await respond(res, cart, 201);
});

export const updateItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, 'Cart item not found');

  const product = await Product.findById(item.product);
  if (!product) {
    item.deleteOne();
    await cart.save();
    throw new ApiError(404, 'This product is no longer available and was removed from your cart');
  }
  const { quantity } = req.body;
  if (quantity > MAX_QTY_PER_ITEM) throw new ApiError(400, `You can buy at most ${MAX_QTY_PER_ITEM} units of one product`);
  if (quantity > product.stock) throw new ApiError(409, `Only ${product.stock} unit(s) of "${product.name}" available`);

  item.quantity = quantity;
  await cart.save();
  await respond(res, cart);
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, 'Cart item not found');
  item.deleteOne();
  await cart.save();
  await respond(res, cart);
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  await cart.save();
  await respond(res, cart);
});

// Merges a guest (localStorage) cart into the saved cart after login.
// Only product IDs and quantities are accepted; everything else is looked up on the server.
export const mergeCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const adjustments = [];

  for (const guestItem of req.body.items) {
    const product = await Product.findById(guestItem.productId);
    if (!product) {
      adjustments.push(`A product in your guest cart is no longer available.`);
      continue;
    }
    const existing = cart.items.find((i) => i.product.toString() === guestItem.productId);
    const wanted = (existing ? existing.quantity : 0) + guestItem.quantity;
    const allowed = Math.min(wanted, product.stock, MAX_QTY_PER_ITEM);

    if (allowed < 1) {
      adjustments.push(`"${product.name}" is out of stock and was not added.`);
      continue;
    }
    if (allowed < wanted) adjustments.push(`Quantity of "${product.name}" was reduced to ${allowed} (stock/limit).`);

    if (existing) existing.quantity = allowed;
    else cart.items.push({ product: product._id, quantity: allowed });
  }

  await cart.save();
  await respond(res, cart, 200, { adjustments });
});
