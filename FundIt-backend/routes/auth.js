const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');

function createToken(user) {
  return jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
}
function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, phone: user.phone,
    accountNumber: user.accountNumber, balance: user.balance,
    totalReceived: user.totalReceived, totalSent: user.totalSent,
    demoBvnVerified: user.demoBvnVerified };
}
async function generateAccountNumber() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const number = String(Math.floor(1000000000 + Math.random() * 9000000000));
    if (!(await User.exists({ accountNumber: number }))) return number;
  }
  throw new Error('Could not generate a unique demo account number. Please retry.');
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;
    if (!name?.trim() || !email?.trim() || !phone?.trim() || !password)
      return res.status(400).json({ message: 'Name, email, phone and password are required.' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (String(password).length < 8) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    if (await User.exists({ email: email.toLowerCase().trim() })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: name.trim(), email, phone: phone.trim(), passwordHash, accountNumber: await generateAccountNumber() });
    return res.status(201).json({ message: 'FundIt demo account created.', token: createToken(user), user: publicUser(user) });
  } catch (error) { next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'Incorrect email or password.' });
    return res.json({ message: 'Login successful.', token: createToken(user), user: publicUser(user) });
  } catch (error) { next(error); }
});

router.get('/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch('/me', auth, async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    if (name !== undefined) req.user.name = String(name).trim();
    if (phone !== undefined) req.user.phone = String(phone).trim();
    if (!req.user.name || !req.user.phone) return res.status(400).json({ message: 'Name and phone cannot be empty.' });
    await req.user.save();
    res.json({ message: 'Profile updated.', user: publicUser(req.user) });
  } catch (error) { next(error); }
});

module.exports = router;
