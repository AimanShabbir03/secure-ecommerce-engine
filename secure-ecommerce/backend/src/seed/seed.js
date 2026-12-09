// Seeds sample products and the first admin user.
// Usage: npm run seed            (adds missing products, creates admin if absent)
//        npm run seed -- --fresh (deletes ALL products first)
import { env, assertDbEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import Product from '../models/Product.js';
import User from '../models/User.js';

assertDbEnv();

const img = (seed) => `https://picsum.photos/seed/${seed}/600/450`;

const products = [
  { name: 'Wireless Noise-Cancelling Headphones', description: 'Over-ear Bluetooth headphones with active noise cancellation and 30-hour battery life.', price: 129.99, category: 'Electronics', stock: 25, image: img('headphones') },
  { name: 'Smart Fitness Watch', description: 'Track steps, heart rate and sleep with a bright AMOLED display and 7-day battery.', price: 89.5, category: 'Electronics', stock: 40, image: img('smartwatch') },
  { name: 'Portable Bluetooth Speaker', description: 'Waterproof pocket speaker with deep bass and 12 hours of playtime.', price: 45.0, category: 'Electronics', stock: 60, image: img('speaker') },
  { name: 'Mechanical Keyboard', description: 'Compact 75% mechanical keyboard with hot-swappable switches and RGB backlight.', price: 74.99, category: 'Electronics', stock: 18, image: img('keyboard') },
  { name: 'Classic Cotton T-Shirt', description: 'Soft 100% organic cotton crew-neck tee. Pre-shrunk and built to last.', price: 19.99, category: 'Clothing', stock: 120, image: img('tshirt') },
  { name: 'Denim Jacket', description: 'Timeless medium-wash denim jacket with a comfortable regular fit.', price: 59.0, category: 'Clothing', stock: 30, image: img('jacket') },
  { name: 'Running Sneakers', description: 'Lightweight breathable sneakers with responsive cushioning for daily runs.', price: 79.95, category: 'Clothing', stock: 35, image: img('sneakers') },
  { name: 'Ceramic Coffee Mug Set', description: 'Set of four 350 ml handmade-style ceramic mugs, dishwasher safe.', price: 28.0, category: 'Home & Kitchen', stock: 50, image: img('mugs') },
  { name: 'Stainless Steel Water Bottle', description: 'Double-wall insulated 750 ml bottle keeps drinks cold 24h or hot 12h.', price: 24.5, category: 'Home & Kitchen', stock: 80, image: img('bottle') },
  { name: 'Scented Soy Candle', description: 'Hand-poured lavender and vanilla soy candle with 45-hour burn time.', price: 16.0, category: 'Home & Kitchen', stock: 70, image: img('candle') },
  { name: 'Leather Notebook Journal', description: 'A5 hardcover journal with 200 pages of thick cream paper.', price: 14.99, category: 'Books & Stationery', stock: 90, image: img('notebook') },
  { name: 'Limited Edition Art Print', description: 'Gallery-quality 18x24 inch art print. Only a few copies left!', price: 39.0, category: 'Books & Stationery', stock: 3, image: img('artprint') },
];

try {
  await connectDB();

  if (process.argv.includes('--fresh')) {
    await Product.deleteMany({});
    console.log('[seed] Removed existing products');
  }

  // Upsert by name so running the seed twice does not create duplicates.
  for (const p of products) {
    await Product.updateOne({ name: p.name }, { $setOnInsert: p }, { upsert: true });
  }
  console.log(`[seed] Products ready (${await Product.countDocuments()} in database)`);

  const { email, password, name } = env.admin;
  if (!email || !password) {
    console.log('[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set - skipping admin creation');
  } else if (!(await User.exists({ email: email.toLowerCase() }))) {
    await User.create({ name, email, password, role: 'admin' }); // password is hashed by the model hook
    console.log(`[seed] Admin user created: ${email}`);
  } else {
    console.log(`[seed] Admin user already exists: ${email}`);
  }
} catch (err) {
  console.error('[seed] Failed:', err.message);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
