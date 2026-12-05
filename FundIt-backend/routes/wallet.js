const router = require('express').Router();
const mongoose = require('mongoose');
const crypto = require('crypto');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
router.use(auth);

router.get('/', async (req, res) => {
  const u = req.user;
  res.json({ accountName: u.name, accountNumber: u.accountNumber, bankName: 'FundIt Demo Bank', balance: u.balance, totalReceived: u.totalReceived, 
    totalSent: u.totalSent, currency: 'NGN', demoBvnVerified: u.demoBvnVerified });
});
router.get('/transactions', async (req, res, next) => {
  try {
    const userId = req.user._id;

    const transactions = await Transaction.find({
  $or: [
    { sender: userId, type: 'sent' },
    { recipient: userId, type: 'received' },
    { recipient: userId, type: 'funding' },
    { sender: userId, type: 'withdrawal' }
  ]
})
  .sort({ createdAt: -1 })
  .limit(100)
  .populate('sender', 'name accountNumber')
  .populate('recipient', 'name accountNumber');

res.json({ transactions });

  } catch (error) {
    next(error);
  }
});

router.get('/recipients/:accountNumber', async (req, res) => {
  const accountNumber = String(req.params.accountNumber);
  if (!/^\d{10}$/.test(accountNumber)) return res.status(400).json({ message: 'Enter a 10-digit demo account number.' });
  if (accountNumber === req.user.accountNumber) return res.status(400).json({ message: 'You cannot transfer to your own account.' });
  const recipient = await User.findOne({ accountNumber }).select('name accountNumber');
  if (!recipient) return res.status(404).json({ message: 'FundIt demo recipient not found.' });
  res.json({ recipient: { name: recipient.name, accountNumber: recipient.accountNumber, bankName: 'FundIt Demo Bank' } });
});

router.post('/transfer', async (req, res, next) => {
  const amount = Number(req.body.amount);
  const accountNumber = String(req.body.accountNumber || '');
  const description = String(req.body.description || 'FundIt demo transfer').trim().slice(0, 100);
  if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100)
    return res.status(400).json({ message: 'Enter a valid amount with up to 2 decimal places.' });
  if (!/^\d{10}$/.test(accountNumber)) return res.status(400).json({ message: 'Enter a valid 10-digit demo account number.' });
  if (accountNumber === req.user.accountNumber) return res.status(400).json({ message: 'You cannot transfer to your own account.' });
  const session = await mongoose.startSession();
  try {
    let response;
    await session.withTransaction(async () => {
      const recipient = await User.findOne({ accountNumber }).session(session);
      if (!recipient) { const error = new Error('Recipient account was not found.'); error.status = 404; throw error; }
      const senderUpdate = await User.updateOne({ _id: req.user._id, balance: { $gte: amount } },
        { $inc: { balance: -amount, totalSent: amount } }, { session });
      if (senderUpdate.modifiedCount !== 1) { const error = new Error('Insufficient demo balance.'); error.status = 400; throw error; }
      await User.updateOne({ _id: recipient._id }, { $inc: { balance: amount, totalReceived: amount } }, { session });
      const reference = `FIT${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
      const senderTransaction = new Transaction({
        reference,
        sender: req.user._id,
        recipient: recipient._id,
        type: "sent",
        amount,
        description,
        status: "successful"
      });

      const recipientTransaction = new Transaction({
        reference: `${reference}-R`,
        sender: req.user._id,
        recipient: recipient._id,
        type: "received",
        amount,
        description,
        status: "successful"
      });

      await senderTransaction.save({ session });
      await recipientTransaction.save({ session });
      const freshSender = await User.findById(req.user._id).session(session);
      response = { message: 'Demo transfer successful.', reference, amount, recipient: { name: recipient.name, accountNumber }, balance: freshSender.balance };
    });
    res.json(response);
  } catch (error) { next(error); }
  finally { await session.endSession(); }
});

// Simulated wallet funding
router.post('/fund', async (req, res, next) => {
  const amount = Number(req.body.amount);
  const description = String(
    req.body.description || 'FundIt demo wallet funding'
  ).trim().slice(0, 100);

  // Validate amount
  if (
    !Number.isFinite(amount) ||
    amount < 100 ||
    amount > 1000000 ||
    Math.round(amount * 100) !== amount * 100
  ) {
    return res.status(400).json({
      message: 'Enter an amount between ₦100 and ₦1,000,000 with up to 2 decimal places.'
    });
  }

  const session = await mongoose.startSession();

  try {
    let response;

    await session.withTransaction(async () => {
      // Increase wallet balance
      const user = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { balance: amount } },
        { new: true, session, runValidators: true }
      );

      if (!user) {
        const error = new Error('User account not found.');
        error.status = 404;
        throw error;
      }

      // Generate transaction reference
      const reference = `FUND${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

      // Create funding transaction
      const transaction = new Transaction({
        reference,
        sender: null,
        recipient: user._id,
        type: 'funding',
        amount,
        description,
        status: 'successful'
      });

      await transaction.save({ session });

      response = {
        message: 'Demo wallet funded successfully.',
        reference,
        amount,
        balance: user.balance,
        currency: 'NGN'
      };
    });

    res.json(response);

  } catch (error) {
    console.error('Wallet funding error:', error);
    next(error);

  } finally {
    await session.endSession();
  }
});
// Simulated wallet withdrawal
router.post('/withdraw', async (req, res, next) => {
  const amount = Number(req.body.amount);

  const description = String(
    req.body.description || 'FundIt demo wallet withdrawal'
  ).trim().slice(0, 100);

  // Validate withdrawal amount
  if (
    !Number.isFinite(amount) ||
    amount < 100 ||
    amount > 1000000 ||
    Math.round(amount * 100) !== amount * 100
  ) {
    return res.status(400).json({
      message: 'Enter an amount between ₦100 and ₦1,000,000 with up to 2 decimal places.'
    });
  }

  const session = await mongoose.startSession();

  try {
    let response;

    await session.withTransaction(async () => {

      // Deduct money only if the user has enough balance
      const user = await User.findOneAndUpdate(
        {
          _id: req.user._id,
          balance: { $gte: amount }
        },
        {
          $inc: { balance: -amount }
        },
        {
          new: true,
          session,
          runValidators: true
        }
      );

      if (!user) {
        const accountExists = await User.exists({
          _id: req.user._id
        }).session(session);

        const error = new Error(
          accountExists
            ? 'Insufficient wallet balance.'
            : 'User account not found.'
        );

        error.status = accountExists ? 400 : 404;
        throw error;
      }

      // Generate transaction reference
      const reference = `WD${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

      // Save withdrawal transaction
      const transaction = new Transaction({
        reference,
        sender: user._id,
        recipient: null,
        type: 'withdrawal',
        amount,
        description,
        status: 'successful'
      });

      await transaction.save({ session });

      response = {
        message: 'Demo withdrawal successful.',
        reference,
        amount,
        balance: user.balance,
        currency: 'NGN'
      };
    });

    res.json(response);

  } catch (error) {
    console.error('Wallet withdrawal error:', error);
    next(error);

  } finally {
    await session.endSession();
  }
});

router.post('/demo-bvn', async (req, res, next) => {
  try {
    const value = String(req.body.fictionalBvn || '');
    if (!/^\d{11}$/.test(value)) return res.status(400).json({ message: 'Enter exactly 11 digits for the fictional demo BVN.' });
    req.user.demoBvnVerified = true;
    req.user.demoBvnLast4 = value.slice(-4);
    await req.user.save();
    res.json({ message: 'Demo verification simulated. No identity was checked.', verified: true, masked: `•••••••${value.slice(-4)}` });
  } catch (error) { next(error); }
});

module.exports = router;
