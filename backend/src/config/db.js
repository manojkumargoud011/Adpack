const mongoose = require('mongoose');

/**
 * Attempts to connect to MongoDB if MONGODB_URI is provided.
 * If MongoDB is unavailable or USE_JSON_FALLBACK=true without a live server,
 * returns { mode: 'json', connected: false } so FairSlot runs seamlessly with
 * its local JSON development store.
 */
async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  const forceJson = process.env.USE_JSON_FALLBACK === 'only';

  if (!uri || forceJson) {
    return {
      mode: 'json',
      connected: false,
      reason: forceJson ? 'Forced JSON mode via USE_JSON_FALLBACK=only' : 'MONGODB_URI not set',
    };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000,
    });
    return {
      mode: 'mongodb',
      connected: true,
      uri,
    };
  } catch (error) {
    console.warn(
      `[DB] MongoDB unavailable (${error.message}). Switching to local JSON development fallback.`
    );
    return {
      mode: 'json',
      connected: false,
      reason: error.message,
    };
  }
}

module.exports = {
  connectDatabase,
};
