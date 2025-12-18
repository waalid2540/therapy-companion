const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET /api/user/profile - Get user profile
router.get('/profile', async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT id, email, name, language, timezone, subscription_tier,
              notifications_enabled, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    res.json({ profile: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PUT /api/user/profile - Update profile
router.put('/profile',
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('language').optional().isIn(['en', 'so', 'ar']),
    body('timezone').optional().trim(),
    body('notificationsEnabled').optional().isBoolean()
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, language, timezone, notificationsEnabled } = req.body;

      const result = await db.query(
        `UPDATE users
         SET name = COALESCE($1, name),
             language = COALESCE($2, language),
             timezone = COALESCE($3, timezone),
             notifications_enabled = COALESCE($4, notifications_enabled),
             updated_at = NOW()
         WHERE id = $5
         RETURNING id, email, name, language, timezone, subscription_tier, notifications_enabled`,
        [name, language, timezone, notificationsEnabled, req.user.id]
      );

      res.json({
        message: 'Profile updated',
        profile: result.rows[0]
      });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/user/password - Change password
router.put('/password',
  [
    body('currentPassword').notEmpty().withMessage('Current password required'),
    body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { currentPassword, newPassword } = req.body;

      // Get current password hash
      const user = await db.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [req.user.id]
      );

      // Verify current password
      const isValid = await bcrypt.compare(currentPassword, user.rows[0].password_hash);
      if (!isValid) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }

      // Hash new password
      const salt = await bcrypt.genSalt(12);
      const newHash = await bcrypt.hash(newPassword, salt);

      await db.query(
        'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
        [newHash, req.user.id]
      );

      res.json({ message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/user/usage - Get usage stats (for showing limits)
router.get('/usage', async (req, res, next) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const usage = await db.query(
      `SELECT * FROM daily_usage WHERE user_id = $1 AND date = $2`,
      [req.user.id, today]
    );

    const limits = {
      free: {
        chatMessagesPerDay: 5,
        journalEntriesPerWeek: 3
      },
      premium: {
        chatMessagesPerDay: -1, // unlimited
        journalEntriesPerWeek: -1
      }
    };

    res.json({
      tier: req.user.subscription_tier,
      limits: limits[req.user.subscription_tier],
      todayUsage: usage.rows[0] || { chat_messages_count: 0, journal_entries_count: 0 }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/user/stats - Get overall user statistics
router.get('/stats', async (req, res, next) => {
  try {
    const stats = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM mood_entries WHERE user_id = $1) as total_moods,
         (SELECT COUNT(*) FROM journal_entries WHERE user_id = $1) as total_journals,
         (SELECT COUNT(*) FROM chat_messages cm
          JOIN chat_sessions cs ON cm.session_id = cs.id
          WHERE cs.user_id = $1 AND cm.role = 'user') as total_chat_messages,
         (SELECT COUNT(*) FROM exercise_completions WHERE user_id = $1) as total_exercises,
         (SELECT COUNT(DISTINCT DATE(created_at)) FROM mood_entries WHERE user_id = $1) as active_days`,
      [req.user.id]
    );

    // Current streak
    const streak = await db.query(
      `WITH dates AS (
         SELECT DISTINCT DATE(created_at) as date
         FROM mood_entries
         WHERE user_id = $1
         ORDER BY date DESC
       )
       SELECT COUNT(*) as streak
       FROM (
         SELECT date,
                date - (ROW_NUMBER() OVER (ORDER BY date DESC))::int as grp
         FROM dates
         WHERE date >= CURRENT_DATE - INTERVAL '30 days'
       ) sub
       WHERE grp = (SELECT date - 1 FROM dates LIMIT 1) - 1
          OR date = CURRENT_DATE`,
      [req.user.id]
    );

    res.json({
      ...stats.rows[0],
      current_streak: parseInt(streak.rows[0]?.streak || 0)
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/user/account - Delete account
router.delete('/account',
  [
    body('password').notEmpty().withMessage('Password required to delete account')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { password } = req.body;

      // Verify password
      const user = await db.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [req.user.id]
      );

      const isValid = await bcrypt.compare(password, user.rows[0].password_hash);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid password' });
      }

      // Delete user (cascades to all related data)
      await db.query('DELETE FROM users WHERE id = $1', [req.user.id]);

      res.json({ message: 'Account deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
