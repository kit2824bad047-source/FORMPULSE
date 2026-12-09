/**
 * server/config/db.js
 * ────────────────────
 * Exports a single function connectDB() that establishes a Mongoose
 * connection to MongoDB Atlas. Call this once from server.js before
 * starting the Express HTTP server.
 */

const mongoose = require('mongoose');

/**
 * connectDB — connects to MongoDB Atlas using the URI stored in
 * the MONGODB_URI environment variable.
 *
 * Returns a Promise that resolves when the connection is open,
 * or rejects with an error if the connection fails.
 */
async function connectDB() {
  // Fail early with a clear message if the env var is missing
  if (!process.env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI is not set. Add it to server/.env before starting the server.'
    );
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: 'formpulse', // always use this database name
  });

  console.log(`✅ MongoDB connected → host: ${mongoose.connection.host}`);
}

module.exports = connectDB;
