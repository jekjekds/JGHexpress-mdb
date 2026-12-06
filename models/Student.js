const mongoose = require('mongoose');

const ALLOWED_STATUSES = ['Enrolled', 'Pending', 'Graduated', 'Dropped'];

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
  status: { type: String, enum: ALLOWED_STATUSES, default: 'Enrolled' },
  remarks: { type: String, trim: true, maxlength: 240, default: '' },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true, versionKey: false });

studentSchema.statics.ALLOWED_STATUSES = ALLOWED_STATUSES;

module.exports = mongoose.model('Student', studentSchema);
