require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const DEMO_MODE = process.env.DEMO_MODE === 'true';

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', mode: DEMO_MODE ? 'demo' : 'production', timestamp: new Date().toISOString() });
});

// WhatsApp Bot Routes (always available)
const whatsappRoutes = require('./routes/whatsapp');
app.use('/whatsapp', whatsappRoutes);

if (DEMO_MODE) {
  // Demo mode - use in-memory routes (no database needed)
  console.log('🎮 Running in DEMO MODE - no database required');
  const demoRoutes = require('./routes/demo');
  app.use('/api', demoRoutes);
} else {
  // Production mode - use real database routes
  const authRoutes = require('./routes/auth');
  const moodRoutes = require('./routes/mood');
  const journalRoutes = require('./routes/journal');
  const chatRoutes = require('./routes/chat');
  const exerciseRoutes = require('./routes/exercises');
  const userRoutes = require('./routes/user');

  app.use('/api/auth', authRoutes);
  app.use('/api/mood', moodRoutes);
  app.use('/api/journal', journalRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/exercises', exerciseRoutes);
  app.use('/api/user', userRoutes);
}

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  if (DEMO_MODE) {
    console.log('📧 Login with any email/password to test');
  }
});

module.exports = app;
