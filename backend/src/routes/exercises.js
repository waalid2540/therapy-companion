const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticate } = require('../middleware/auth');

// Exercise definitions
const exercises = {
  breathing: [
    {
      id: 'box-breathing',
      name: { en: 'Box Breathing', so: 'Neefsashada Sanduuqa', ar: 'تنفس المربع' },
      description: {
        en: 'Breathe in for 4 seconds, hold for 4, out for 4, hold for 4. Repeat.',
        so: 'Neefso 4 ilbiriqsi, hay 4, ka bixi 4, hay 4. Ku celi.',
        ar: 'تنفس لمدة 4 ثوانٍ، احبس 4، أخرج 4، احبس 4. كرر.'
      },
      duration: 240,
      pattern: { inhale: 4, hold1: 4, exhale: 4, hold2: 4 },
      tier: 'free'
    },
    {
      id: '478-breathing',
      name: { en: '4-7-8 Breathing', so: 'Neefsashada 4-7-8', ar: 'تنفس 4-7-8' },
      description: {
        en: 'Breathe in for 4 seconds, hold for 7, exhale slowly for 8. Great for sleep.',
        so: 'Neefso 4 ilbiriqsi, hay 7, si tartiib ah u neefso 8.',
        ar: 'تنفس لمدة 4 ثوانٍ، احبس 7، أخرج ببطء 8.'
      },
      duration: 180,
      pattern: { inhale: 4, hold1: 7, exhale: 8, hold2: 0 },
      tier: 'free'
    },
    {
      id: 'calming-breath',
      name: { en: 'Calming Breath', so: 'Neefsashada Xasilloonida', ar: 'تنفس مهدئ' },
      description: {
        en: 'Long exhales to activate your parasympathetic nervous system.',
        so: 'Neefsasho dheer si aad u hawlgeliso nidaamkaaga neerfaha.',
        ar: 'زفير طويل لتنشيط جهازك العصبي السمبثاوي.'
      },
      duration: 300,
      pattern: { inhale: 4, hold1: 2, exhale: 6, hold2: 2 },
      tier: 'premium'
    }
  ],
  grounding: [
    {
      id: '54321-grounding',
      name: { en: '5-4-3-2-1 Grounding', so: '5-4-3-2-1 Saldhig', ar: 'تأريض 5-4-3-2-1' },
      description: {
        en: 'Notice 5 things you see, 4 you feel, 3 you hear, 2 you smell, 1 you taste.',
        so: 'Fiiri 5 waxyaabo aad aragto, 4 aad dareento, 3 aad maqasho, 2 aad urisho, 1 aad dhadhamisho.',
        ar: 'لاحظ 5 أشياء تراها، 4 تشعر بها، 3 تسمعها، 2 تشمها، 1 تتذوقها.'
      },
      duration: 300,
      tier: 'free',
      steps: [
        { en: 'Look around and name 5 things you can see', so: 'Fiiri oo sheeg 5 waxyaabo aad arki karto', ar: 'انظر حولك وسمِّ 5 أشياء يمكنك رؤيتها' },
        { en: 'Notice 4 things you can physically feel', so: 'Fiiri 4 waxyaabo aad jidh ahaan dareemi karto', ar: 'لاحظ 4 أشياء يمكنك الشعور بها جسديًا' },
        { en: 'Listen for 3 sounds around you', so: 'Dhageyso 3 cod oo ku wareegsan', ar: 'استمع إلى 3 أصوات من حولك' },
        { en: 'Identify 2 things you can smell', so: 'Aqoonso 2 wax aad uri karto', ar: 'حدد شيئين يمكنك شمهما' },
        { en: 'Notice 1 thing you can taste', so: 'Fiiri 1 wax aad dhadhamin karto', ar: 'لاحظ شيئًا واحدًا يمكنك تذوقه' }
      ]
    },
    {
      id: 'body-scan',
      name: { en: 'Body Scan', so: 'Baadhitaanka Jirka', ar: 'مسح الجسم' },
      description: {
        en: 'Slowly scan your body from head to toe, noticing sensations without judgment.',
        so: 'Si tartiib ah u baadh jirkaaga madaxa ilaa cagaha.',
        ar: 'امسح جسمك ببطء من الرأس إلى أخمص القدمين.'
      },
      duration: 600,
      tier: 'premium'
    }
  ],
  cbt: [
    {
      id: 'thought-record',
      name: { en: 'Thought Record', so: 'Diiwaanka Fikradaha', ar: 'سجل الأفكار' },
      description: {
        en: 'Identify and challenge negative thought patterns using CBT technique.',
        so: 'Aqoonso oo caqabad ka dhig qaababka fikradaha xun.',
        ar: 'حدد وتحدَّ أنماط التفكير السلبية.'
      },
      duration: 600,
      tier: 'premium',
      fields: [
        { id: 'situation', label: { en: 'Situation', so: 'Xaaladda', ar: 'الموقف' } },
        { id: 'thought', label: { en: 'Automatic Thought', so: 'Fikradda Tooska ah', ar: 'الفكرة التلقائية' } },
        { id: 'emotion', label: { en: 'Emotion (0-100%)', so: 'Dareenka', ar: 'المشاعر' } },
        { id: 'evidence_for', label: { en: 'Evidence For', so: 'Caddaynta', ar: 'الدليل المؤيد' } },
        { id: 'evidence_against', label: { en: 'Evidence Against', so: 'Caddaynta ka dhanka ah', ar: 'الدليل المعارض' } },
        { id: 'balanced', label: { en: 'Balanced Thought', so: 'Fikradda Dheelitiran', ar: 'الفكرة المتوازنة' } }
      ]
    }
  ]
};

// All routes require authentication
router.use(authenticate);

// GET /api/exercises - Get all exercises
router.get('/', (req, res) => {
  const language = req.user.language || 'en';
  const tier = req.user.subscription_tier;

  // Format exercises with user's language
  const formattedExercises = {};

  for (const [category, categoryExercises] of Object.entries(exercises)) {
    formattedExercises[category] = categoryExercises.map(ex => ({
      id: ex.id,
      name: ex.name[language] || ex.name.en,
      description: ex.description[language] || ex.description.en,
      duration: ex.duration,
      locked: ex.tier === 'premium' && tier === 'free',
      tier: ex.tier
    }));
  }

  res.json({ exercises: formattedExercises });
});

// GET /api/exercises/:id - Get exercise details
router.get('/:id', (req, res) => {
  const language = req.user.language || 'en';
  const tier = req.user.subscription_tier;

  // Find exercise
  let exercise = null;
  for (const categoryExercises of Object.values(exercises)) {
    exercise = categoryExercises.find(ex => ex.id === req.params.id);
    if (exercise) break;
  }

  if (!exercise) {
    return res.status(404).json({ error: 'Exercise not found' });
  }

  // Check if locked
  if (exercise.tier === 'premium' && tier === 'free') {
    return res.status(403).json({
      error: 'Premium exercise',
      message: 'Upgrade to premium to access this exercise'
    });
  }

  // Format for response
  const formatted = {
    id: exercise.id,
    name: exercise.name[language] || exercise.name.en,
    description: exercise.description[language] || exercise.description.en,
    duration: exercise.duration,
    pattern: exercise.pattern,
    steps: exercise.steps?.map(s => s[language] || s.en),
    fields: exercise.fields?.map(f => ({
      id: f.id,
      label: f.label[language] || f.label.en
    }))
  };

  res.json({ exercise: formatted });
});

// POST /api/exercises/:id/complete - Log exercise completion
router.post('/:id/complete',
  [
    body('durationSeconds').optional().isInt({ min: 1 })
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { durationSeconds } = req.body;

      const result = await db.query(
        `INSERT INTO exercise_completions (user_id, exercise_id, duration_seconds)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [req.user.id, req.params.id, durationSeconds]
      );

      res.status(201).json({
        message: 'Exercise completed',
        completion: result.rows[0]
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/exercises/stats - Get exercise statistics
router.get('/user/stats', async (req, res, next) => {
  try {
    const stats = await db.query(
      `SELECT
         COUNT(*) as total_completions,
         SUM(duration_seconds) as total_seconds,
         COUNT(DISTINCT DATE(completed_at)) as active_days
       FROM exercise_completions
       WHERE user_id = $1
       AND completed_at >= NOW() - INTERVAL '30 days'`,
      [req.user.id]
    );

    const byExercise = await db.query(
      `SELECT exercise_id, COUNT(*) as count
       FROM exercise_completions
       WHERE user_id = $1
       GROUP BY exercise_id
       ORDER BY count DESC`,
      [req.user.id]
    );

    res.json({
      summary: stats.rows[0],
      byExercise: byExercise.rows
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
