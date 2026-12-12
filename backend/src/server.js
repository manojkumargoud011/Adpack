require('dotenv').config();
const { connectDatabase } = require('./config/db');
const { DataStore } = require('./repositories/dataStore');
const { seedDemoData } = require('./seed/seedDemoData');
const { createApp } = require('./app');

async function startServer() {
  const dbInfo = await connectDatabase();
  const store = new DataStore({ mode: dbInfo.mode });

  const seedResult = await seedDemoData(store);
  if (seedResult.seeded) {
    console.log('[Seed] Initialized FairSlot demo dataset:', seedResult.counts);
  }

  const app = createApp(store, dbInfo);
  const port = Number(process.env.PORT) || 5001;

  app.listen(port, () => {
    console.log(`[FairSlot Backend] Listening on http://localhost:${port} (DB: ${dbInfo.mode})`);
  });
}

startServer().catch((err) => {
  console.error('[FairSlot Backend] Failed to start:', err);
  process.exit(1);
});
