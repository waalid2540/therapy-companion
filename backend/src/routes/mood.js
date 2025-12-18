const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// POST /api/mood - Create mood entry
router.post('/',
  [
    body('moodScore').isInt({ min: 1, max: 5 }).withMessage('Mood score must be between 1 and 5'),
    body('note').optional().trim().isLength({ max: 1000 }).withMessage('Note too long'),
    body('factors').optional().isArray().withMessage('Factors must be an array')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { moodScore, note, factors } = req.body;

      const result = await db.query(
        `INSERT INTO mood_entries (user_id, mood_score, note, factors)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [req.user.id, moodScore, note, factors || []]
      );

      res.status(201).json({
        message: 'Mood logged successfully',
        entry: result.rows[0]
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/mood - Get mood entries with pagination
router.get('/',
  [
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('offset').optional().isInt({ min: 0 }).toInt(),
    query('startDate').optional().isISO8601(),
    query('endDate').optional().isISO8601()
  ],
  async (req, res, next) => {
    try {
      const { limit = 30, offset = 0, startDate, endDate } = req.query;

      let queryText = `
        SELECT * FROM mood_entries
        WHERE user_id = $1
      `;
      const params = [req.user.id];
      let paramCount = 1;

      if (startDate) {
        paramCount++;
        queryText += ` AND created_at >= $${paramCount}`;
        params.push(startDate);
      }

      if (endDate) {
        paramCount++;
        queryText += ` AND created_at <= $${paramCount}`;
        params.push(endDate);
      }

      queryText += ` ORDER BY created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
      params.push(limit, offset);

      const result = await db.query(queryText, params);

      res.json({
        entries: result.rows,
        pagination: { limit, offset, count: result.rows.length }
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/mood/stats - Get mood statistics
router.get('/stats',
  [
    query('period').optional().isIn(['week', 'month', 'year']).withMessage('Invalid period')
  ],
  async (req, res, next) => {
    try {
      const { period = 'week' } = req.query;

      const intervals = {
        week: '7 days',
        month: '30 days',
        year: '365 days'
      };

      // Average mood and count
      const stats = await db.query(
        `SELECT
           COUNT(*) as total_entries,
           ROUND(AVG(mood_score), 2) as average_mood,
           MIN(mood_score) as lowest_mood,
           MAX(mood_score) as highest_mood
         FROM mood_entries
         WHERE user_id = $1
         AND created_at >= NOW() - INTERVAL '${intervals[period]}'`,
        [req.user.id]
      );

      // Mood distribution
      const distribution = await db.query(
        `SELECT mood_score, COUNT(*) as count
         FROM mood_entries
         WHERE user_id = $1
         AND created_at >= NOW() - INTERVAL '${intervals[period]}'
         GROUP BY mood_score
         ORDER BY mood_score`,
        [req.user.id]
      );

      // Daily averages for chart
      const dailyAverages = await db.query(
        `SELECT
           DATE(created_at) as date,
           ROUND(AVG(mood_score), 2) as average
         FROM mood_entries
         WHERE user_id = $1
         AND created_at >= NOW() - INTERVAL '${intervals[period]}'
         GROUP BY DATE(created_at)
         ORDER BY date`,
        [req.user.id]
      );

      // Most common factors
      const factors = await db.query(
        `SELECT unnest(factors) as factor, COUNT(*) as count
         FROM mood_entries
         WHERE user_id = $1
         AND created_at >= NOW() - INTERVAL '${intervals[period]}'
         AND factors IS NOT NULL
         GROUP BY factor
         ORDER BY count DESC
         LIMIT 10`,
        [req.user.id]
      );

      res.json({
        period,
        summary: stats.rows[0],
        distribution: distribution.rows,
        dailyAverages: dailyAverages.rows,
        topFactors: factors.rows
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/mood/insights - AI-powered insights
router.get('/insights', async (req, res, next) => {
  try {
    // Get recent mood data
    const recentMoods = await db.query(
      `SELECT mood_score, note, factors, created_at
       FROM mood_entries
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 14`,
      [req.user.id]
    );

    if (recentMoods.rows.length < 3) {
      return res.json({
        insights: [],
        message: 'Log at least 3 mood entries to get insights'
      });
    }

    // Calculate basic insights
    const moods = recentMoods.rows;
    const avgMood = moods.reduce((sum, m) => sum + m.mood_score, 0) / moods.length;
    const insights = [];

    // Trend detection
    const recentAvg = moods.slice(0, 3).reduce((sum, m) => sum + m.mood_score, 0) / 3;
    const olderAvg = moods.slice(-3).reduce((sum, m) => sum + m.mood_score, 0) / 3;

    if (recentAvg > olderAvg + 0.5) {
      insights.push({
        type: 'positive',
        message: 'Your mood has been improving recently! Keep up what you\'re doing.'
      });
    } else if (recentAvg < olderAvg - 0.5) {
      insights.push({
        type: 'support',
        message: 'Your mood has dipped lately. Consider trying a breathing exercise or journaling about what\'s on your mind.'
      });
    }

    // Factor analysis
    const allFactors = moods.flatMap(m => m.factors || []);
    if (allFactors.length > 0) {
      const factorCounts = allFactors.reduce((acc, f) => {
        acc[f] = (acc[f] || 0) + 1;
        return acc;
      }, {});
      const topFactor = Object.entries(factorCounts).sort((a, b) => b[1] - a[1])[0];
      if (topFactor) {
        insights.push({
          type: 'info',
          message: `"${topFactor[0]}" appears frequently in your mood logs. Pay attention to how this affects you.`
        });
      }
    }

    res.json({ insights, averageMood: avgMood.toFixed(2) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/mood/:id - Delete mood entry
router.delete('/:id', async (req, res, next) => {
  try {
    const result = await db.query(
      'DELETE FROM mood_entries WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Entry not found' });
    }

    res.json({ message: 'Entry deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
