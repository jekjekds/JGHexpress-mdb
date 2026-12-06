const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  course: { type: String, required: true, trim: true, maxlength: 120 },
  yearLevel: { type: Number, required: true, min: 1, max: 6, validate: Number.isInteger },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.']
  },
  contact: { type: String, trim: true, maxlength: 30, default: '' },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true, versionKey: false });

module.exports = mongoose.model('Student', studentSchema);
