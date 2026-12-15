// config/db.js
const mongoose = require('mongoose');

// Set strictQuery explicitly to suppress the warning
mongoose.set('strictQuery', true);

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI); // Remove deprecated options
    console.log('MongoDB connected successfully');
  } catch (error) {
    connectDB.lastError = error.message;
    console.error('MongoDB connection error:', error.message);
  }
};

module.exports = connectDB;
