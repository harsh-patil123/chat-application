const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    console.log('⚠️ MONGODB_URI is not defined. Falling back to In-Memory database.');
    process.env.USE_MEMORY_DB = 'true';
    return false;
  }

  try {
    // Attempt connecting to MongoDB with a short timeout to handle failures quickly
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 4000
    });
    isConnected = true;
    console.log('✅ Connected to MongoDB successfully.');
    return true;
  } catch (error) {
    console.error(`❌ MongoDB connection failed: ${error.message}`);
    console.log('⚠️ Falling back to In-Memory database.');
    process.env.USE_MEMORY_DB = 'true';
    return false;
  }
};

module.exports = {
  connectDB,
  isConnected: () => isConnected
};
