const mongoose = require('mongoose');

mongoose.set('strictQuery', true);
// Queries otherwise fail at 10s while the driver is still choosing a server.
mongoose.set('bufferTimeoutMS', 20000);

const RETRY_MS = 5000;
let connecting = null;
let retryTimer = null;

function scheduleRetry() {
  if (retryTimer || mongoose.connection.readyState === 1) {
    return;
  }
  retryTimer = setTimeout(() => {
    retryTimer = null;
    connectDB().catch(() => {});
  }, RETRY_MS);
  if (typeof retryTimer.unref === 'function') {
    retryTimer.unref();
  }
}

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    connectDB.lastError = null;
    return;
  }
  if (connecting) {
    return connecting;
  }

  if (!process.env.MONGO_URI) {
    connectDB.lastError = 'MONGO_URI is not set';
    scheduleRetry();
    throw new Error(connectDB.lastError);
  }

  connecting = mongoose
    .connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 45000,
      maxPoolSize: 5,
    })
    .then(() => {
      connectDB.lastError = null;
      console.log('MongoDB connected successfully');
    })
    .catch((error) => {
      connectDB.lastError = error.message;
      console.error('MongoDB connection error:', error.message);
      scheduleRetry();
      throw error;
    })
    .finally(() => {
      connecting = null;
    });

  return connecting;
}

mongoose.connection.on('disconnected', () => {
  if (!connectDB.lastError) {
    connectDB.lastError = 'disconnected';
  }
  scheduleRetry();
});

mongoose.connection.on('error', (error) => {
  connectDB.lastError = error.message;
});

module.exports = connectDB;
