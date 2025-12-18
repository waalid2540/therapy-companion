const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticate, checkUsageLimit } = require('../middleware/auth');

// Journal prompts by language
const journalPrompts = {
  en: [
    "What made you smile today?",
    "What's one thing you're grateful for right now?",
    "Describe a challenge you faced today and how you handled it.",
    "What emotions are you experiencing right now?",
    "Write about something you're looking forward to.",
    "What's one kind thing you did for yourself today?",
    "Describe a moment when you felt at peace.",
    "What would you tell your younger self?",
    "What's something you learned about yourself recently?",
    "Write about a person who positively impacted your life."
  ],
  so: [
    "Maxaa maanta ku qoslay?",
    "Maxaad ku mahadsantahay hadda?",
    "Sheeg caqabad aad maanta la kulantay.",
    "Dareen noocee ah ayaad hadda dareemaysaa?",
    "Wax ku saabsan wax aad rajaynayso ku qor."
  ],
  ar: [
    "ما الذي جعلك تبتسم اليوم؟",
    "ما الشيء الذي تشعر بالامتنان له الآن؟",
    "صف تحديًا واجهته اليوم وكيف تعاملت معه.",
    "ما المشاعر التي تمر بها الآن؟",
    "اكتب عن شيء تتطلع إليه."
  ]
};

// All routes require authentication
router.use(authenticate);

// GET /api/journal/prompt - Get random writing prompt
router.get('/prompt', (req, res) => {
  const language = req.user.language || 'en';
  const prompts = journalPrompts[language] || journalPrompts.en;
  const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

  res.json({ prompt: randomPrompt });
});

// POST /api/journal - Create journal entry
router.post('/',
  checkUsageLimit('journal'),
  [
    body('content').trim().notEmpty().withMessage('Content required')
      .isLength({ max: 10000 }).withMessage('Content too long'),
    body('title').optional().trim().isLength({ max: 255 }),
    body('prompt').optional().trim(),
    body('moodId').optional().isUUID()
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { content, title, prompt, moodId } = req.body;

      const result = await db.query(
        `INSERT INTO journal_entries (user_id, content, title, prompt, mood_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [req.user.id, content, title, prompt, moodId]
      );

      // Increment usage counter for free users
      if (req.user.subscription_tier === 'free') {
        await db.query(
          `INSERT INTO daily_usage (user_id, date, journal_entries_count)
           VALUES ($1, CURRENT_DATE, 1)
           ON CONFLICT (user_id, date)
           DO UPDATE SET journal_entries_count = daily_usage.journal_entries_count + 1`,
          [req.user.id]
        );
      }

      res.status(201).json({
        message: 'Journal entry saved',
        entry: result.rows[0]
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/journal - Get journal entries
router.get('/',
  [
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('offset').optional().isInt({ min: 0 }).toInt(),
    query('search').optional().trim()
  ],
  async (req, res, next) => {
    try {
      const { limit = 20, offset = 0, search } = req.query;

      let queryText = `
        SELECT j.*, m.mood_score
        FROM journal_entries j
        LEFT JOIN mood_entries m ON j.mood_id = m.id
        WHERE j.user_id = $1
      `;
      const params = [req.user.id];

      if (search) {
        queryText += ` AND (j.content ILIKE $2 OR j.title ILIKE $2)`;
        params.push(`%${search}%`);
      }

      queryText += ` ORDER BY j.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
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

// GET /api/journal/:id - Get single journal entry
router.get('/:id', async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT j.*, m.mood_score
       FROM journal_entries j
       LEFT JOIN mood_entries m ON j.mood_id = m.id
       WHERE j.id = $1 AND j.user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Entry not found' });
    }

    res.json({ entry: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PUT /api/journal/:id - Update journal entry
router.put('/:id',
  [
    body('content').optional().trim().notEmpty().isLength({ max: 10000 }),
    body('title').optional().trim().isLength({ max: 255 })
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { content, title } = req.body;

      const result = await db.query(
        `UPDATE journal_entries
         SET content = COALESCE($1, content),
             title = COALESCE($2, title),
             updated_at = NOW()
         WHERE id = $3 AND user_id = $4
         RETURNING *`,
        [content, title, req.params.id, req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Entry not found' });
      }

      res.json({
        message: 'Entry updated',
        entry: result.rows[0]
      });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/journal/:id - Delete journal entry
router.delete('/:id', async (req, res, next) => {
  try {
    const result = await db.query(
      'DELETE FROM journal_entries WHERE id = $1 AND user_id = $2 RETURNING id',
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
