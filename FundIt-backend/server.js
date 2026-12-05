require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');

const app = express();

// Security and middleware
app.use(helmet());

app.use(cors({
    origin: "https://fundit-d9ry.onrender.com",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: '20kb' }));

// Rate limiting
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false
  })
);

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/wallet', require('./routes/wallet'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'FundIt Demo API'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: 'API route not found.'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);

  if (err.code === 11000) {
    return res.status(409).json({
      message: 'Email or account number already exists. Please retry.'
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: err.message
    });
  }

  res.status(err.status || 500).json({
    message: err.status
      ? err.message
      : 'Something went wrong on the server.'
  });
});

// Start server
const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`FundIt API running at http://localhost:${PORT}`);
    });
  })
  .catch(error => {
    console.error('Could not start FundIt API:', error.message);
    process.exit(1);
  });