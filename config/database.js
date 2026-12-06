const mongoose = require('mongoose');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const User = require('../models/User');

const connectDB = async () => {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/JGH';
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    // Remove obsolete unique index from older versions if present.
    try {
      await Student.collection.dropIndex('studentId_1');
    } catch (error) {
      if (![26, 27].includes(error.code)) throw error;
    }
    await Promise.all([Student.init(), Teacher.init(), User.init()]);
    console.log('MongoDB Connected Successfully');
  } catch (error) {
    console.error('Database Connection Failed:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
