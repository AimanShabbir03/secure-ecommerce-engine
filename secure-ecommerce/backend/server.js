// Entry point: validate configuration, connect to MongoDB, start the HTTP server.
import { env, assertServerEnv } from './src/config/env.js';
import { connectDB, disconnectDB } from './src/config/db.js';

assertServerEnv();

const { default: app } = await import('./src/app.js');

try {
  await connectDB();
} catch (err) {
  console.error('[db] Could not connect to MongoDB:', err.message);
  process.exit(1);
}

const server = app.listen(env.port, () => console.log(`[server] API running on http://localhost:${env.port} (${env.nodeEnv})`));

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n[server] ${signal} received, shutting down...`);
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => console.error('[server] Unhandled rejection:', reason));
