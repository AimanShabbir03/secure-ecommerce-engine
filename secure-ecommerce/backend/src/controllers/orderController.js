import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const myOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: { orders } });
});

// Filtering by BOTH id and user guarantees customers can never read someone else's order.
// A foreign order id returns 404 so its existence is not leaked.
export const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ success: true, data: { order } });
});

// Used by the success page to show the status. It only READS the status set by the webhook;
// the redirect itself is never treated as proof of payment.
export const getOrderBySession = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ stripeSessionId: req.params.sessionId, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ success: true, data: { order } });
});
