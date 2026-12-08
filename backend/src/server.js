import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { emailEnabled } from './lib/mailer.js';
import { ensureFirstAdmin } from './lib/auth.js';
import { migrateBookings, seedCatalog } from './lib/seed.js';

mongoose.set('strictQuery', true);

async function main() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(config.mongoUri, { dbName: config.mongoDb, serverSelectionTimeoutMS: 15000 });
  console.log(`MongoDB connected (database "${config.mongoDb}")`);

  // One-off upgrades; each step does nothing once done.
  await ensureFirstAdmin();
  await migrateBookings();
  await seedCatalog();

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`Hummingbird API on http://localhost:${config.port}/api`);
    console.log(`Email: ${emailEnabled ? 'enabled' : 'not configured (no emails are sent)'}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Could not start:', err.message);
  if (/whitelist|IP|ENOTFOUND|timed out|Server selection/i.test(err.message)) {
    console.error('Check MONGODB_URI, and that this computer\'s IP address is allowed in Atlas > Network Access.');
  }
  process.exit(1);
});
