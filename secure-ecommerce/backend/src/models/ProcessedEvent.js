import mongoose from 'mongoose';

// Records Stripe event IDs that were fully processed so duplicate deliveries are ignored.
const processedEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  type: { type: String },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }, // auto-delete after 30 days
});

export default mongoose.model('ProcessedEvent', processedEventSchema);
