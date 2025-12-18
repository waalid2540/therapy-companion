const jwt = require('jsonwebtoken');
const db = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from database
    const result = await db.query(
      'SELECT id, email, name, language, subscription_tier FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    next(err);
  }
};

// Check subscription limits
const checkUsageLimit = (feature) => {
  return async (req, res, next) => {
    try {
      if (req.user.subscription_tier === 'premium') {
        return next(); // Premium users have no limits
      }

      const today = new Date().toISOString().split('T')[0];

      // Get or create daily usage record
      let usage = await db.query(
        `INSERT INTO daily_usage (user_id, date)
         VALUES ($1, $2)
         ON CONFLICT (user_id, date) DO UPDATE SET user_id = $1
         RETURNING *`,
        [req.user.id, today]
      );

      usage = usage.rows[0];

      // Define limits for free tier
      const limits = {
        chat: { field: 'chat_messages_count', max: 5 },
        journal: { field: 'journal_entries_count', max: 3 }
      };

      const limit = limits[feature];
      if (limit && usage[limit.field] >= limit.max) {
        return res.status(429).json({
          error: 'Daily limit reached',
          message: `Free users can only use ${limit.max} ${feature} messages per day. Upgrade to premium for unlimited access.`,
          limit: limit.max,
          used: usage[limit.field]
        });
      }

      req.dailyUsage = usage;
      next();
    } catch (err) {
      next(err);
    }
  };
};

module.exports = { authenticate, checkUsageLimit };
