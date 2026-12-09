import mongoose from 'mongoose';

// Snapshot of each purchased line. Name/price/image are copied so order history
// stays correct even if the product is edited or deleted later.
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    image: { type: String },
    category: { type: String },
    unitPriceCents: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const shippingSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String },
    city: { type: String, required: true },
    state: { type: String },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
    phone: { type: String },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    shippingAddress: { type: shippingSchema, required: true },
    totalAmountCents: { type: Number, required: true, min: 1 },
    currency: { type: String, required: true },
    // Only the verified webhook may move this to "paid".
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'cancelled', 'refunded'],
      default: 'pending',
      index: true,
    },
    // pending -> processing (claimed by webhook) -> deducted | failed
    inventoryStatus: {
      type: String,
      enum: ['pending', 'processing', 'deducted', 'failed'],
      default: 'pending',
    },
    stripeSessionId: { type: String, unique: true, sparse: true },
    stripePaymentIntentId: { type: String },
    cartFingerprint: { type: String, index: true }, // detects duplicate checkout requests
    paidAt: { type: Date },
    note: { type: String }, // failure / refund explanation
  },
  { timestamps: true }
);

orderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    ret.totalAmount = ret.totalAmountCents / 100;
    ret.items = (ret.items || []).map((i) => ({
      ...i,
      unitPrice: i.unitPriceCents / 100,
      lineTotal: i.lineTotalCents / 100,
    }));
    delete ret._id;
    delete ret.__v;
    delete ret.cartFingerprint;
    return ret;
  },
});

export default mongoose.model('Order', orderSchema);
