// Atomic inventory operations.
// Each decrement uses a conditional update ({ stock: { $gte: qty } }) so two concurrent
// orders can never push stock below zero (no overselling), without needing a replica set.
import Product from '../models/Product.js';

export async function restoreStock(lines) {
  for (const line of lines) {
    try {
      await Product.updateOne({ _id: line.product }, { $inc: { stock: line.quantity } });
    } catch (err) {
      console.error(`[inventory] FAILED to restore stock for ${line.product}`, err);
    }
  }
}

// Returns { ok: true } or { ok: false, failedItem }. On failure everything already
// deducted by this call is rolled back, so the operation is all-or-nothing.
export async function deductStock(lines) {
  const deducted = [];
  for (const line of lines) {
    const result = await Product.updateOne(
      { _id: line.product, stock: { $gte: line.quantity } },
      { $inc: { stock: -line.quantity } }
    );
    if (result.modifiedCount !== 1) {
      await restoreStock(deducted);
      return { ok: false, failedItem: line.name };
    }
    deducted.push(line);
  }
  return { ok: true };
}
