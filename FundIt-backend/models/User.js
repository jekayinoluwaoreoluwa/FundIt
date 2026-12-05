const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  accountNumber: { type: String, required: true, unique: true, index: true },
  balance: { type: Number, default: 10000, min: 0 },
  totalReceived: { type: Number, default: 0, min: 0 },
  totalSent: { type: Number, default: 0, min: 0 },
  demoBvnVerified: { type: Boolean, default: false },
  demoBvnLast4: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
