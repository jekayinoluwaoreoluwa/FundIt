const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  reference: { type: String, required: true, unique: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  type: { type: String, enum: ['sent', 'received', 'funding', 'withdrawal'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  description: { type: String, trim: true, maxlength: 100, default: 'FundIt demo transfer' },
  status: { type: String, enum: ['successful'], default: 'successful' }
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);
