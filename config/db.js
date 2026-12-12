const mongoose = require('mongoose');

async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/secure_connect_lab4';
  try {
    await mongoose.connect(mongoUri);
    console.log('[db] connected to mongodb');
  } catch (error) {
    console.error('[db] mongodb connection error:', error.message);
    process.exit(1);
  }
}

module.exports = connectDB;
