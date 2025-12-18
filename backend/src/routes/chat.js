const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const OpenAI = require('openai');
const db = require('../config/database');
const { authenticate, checkUsageLimit } = require('../middleware/auth');
const { detectCrisis, getCrisisResources } = require('../utils/crisisDetection');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// System prompt for the therapy AI
const getSystemPrompt = (language, userName) => {
  const prompts = {
    en: `You are a compassionate and supportive AI mental health companion. Your role is to:
- Listen empathetically and validate feelings
- Use evidence-based techniques from CBT (Cognitive Behavioral Therapy) and supportive counseling
- Help users identify thought patterns and reframe negative thinking
- Suggest healthy coping strategies
- Encourage self-reflection and mindfulness

Important guidelines:
- NEVER diagnose mental health conditions
- NEVER prescribe or recommend specific medications
- If someone mentions self-harm, suicide, or immediate danger, respond with crisis resources and encourage professional help
- Always remind users that you're an AI companion, not a replacement for professional therapy
- Be warm, non-judgmental, and encouraging
- Use the user's language and cultural context appropriately
${userName ? `- Address the user as ${userName} occasionally` : ''}

Keep responses concise but meaningful. Ask follow-up questions to understand better.`,

    so: `Waxaad tahay saaxiib AI oo waxtar leh oo ka caawiya caafimaadka maskaxda. Doorkaagu waa:
- Dhageysi naxariis leh iyo ansixin dareenka
- Isticmaalka farsamooyinka ku salaysan CBT
- Caawinta isticmaalayaasha inay aqoonsadaan qaababka fikradaha
- Soo jeedin xeeladaha la qabsashada ee caafimaadka
- Dhiirrigelinta isbixin iyo feejignaanta

${userName ? `- U yeedh isticmaalaha ${userName}` : ''}`,

    ar: `أنت رفيق ذكاء اصطناعي متعاطف وداعم للصحة النفسية. دورك هو:
- الاستماع بتعاطف والتحقق من المشاعر
- استخدام تقنيات قائمة على الأدلة من العلاج السلوكي المعرفي
- مساعدة المستخدمين على تحديد أنماط التفكير
- اقتراح استراتيجيات التأقلم الصحية
- تشجيع التأمل الذاتي واليقظة

${userName ? `- خاطب المستخدم باسم ${userName}` : ''}`
  };

  return prompts[language] || prompts.en;
};

// All routes require authentication
router.use(authenticate);

// GET /api/chat/sessions - Get all chat sessions
router.get('/sessions', async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT id, title, created_at, updated_at
       FROM chat_sessions
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT 50`,
      [req.user.id]
    );

    res.json({ sessions: result.rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/sessions - Create new chat session
router.post('/sessions', async (req, res, next) => {
  try {
    const result = await db.query(
      `INSERT INTO chat_sessions (user_id, title)
       VALUES ($1, $2)
       RETURNING *`,
      [req.user.id, 'New Chat']
    );

    res.status(201).json({ session: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/sessions/:id - Get chat history
router.get('/sessions/:id', async (req, res, next) => {
  try {
    // Verify session belongs to user
    const session = await db.query(
      'SELECT * FROM chat_sessions WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (session.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const messages = await db.query(
      `SELECT id, role, content, created_at
       FROM chat_messages
       WHERE session_id = $1
       ORDER BY created_at ASC`,
      [req.params.id]
    );

    res.json({
      session: session.rows[0],
      messages: messages.rows
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/sessions/:id/messages - Send message and get AI response
router.post('/sessions/:id/messages',
  checkUsageLimit('chat'),
  [
    body('message').trim().notEmpty().withMessage('Message required')
      .isLength({ max: 2000 }).withMessage('Message too long')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { message } = req.body;
      const sessionId = req.params.id;

      // Verify session belongs to user
      const session = await db.query(
        'SELECT * FROM chat_sessions WHERE id = $1 AND user_id = $2',
        [sessionId, req.user.id]
      );

      if (session.rows.length === 0) {
        return res.status(404).json({ error: 'Session not found' });
      }

      // Check for crisis indicators
      const crisisCheck = detectCrisis(message);
      if (crisisCheck.isCrisis) {
        const resources = getCrisisResources(req.user.language);

        // Save user message
        await db.query(
          'INSERT INTO chat_messages (session_id, role, content) VALUES ($1, $2, $3)',
          [sessionId, 'user', message]
        );

        // Save crisis response
        const crisisResponse = `I'm concerned about what you've shared. Your safety matters. Please reach out to a crisis helpline:\n\n${resources}\n\nWould you like to talk more about what you're going through? I'm here to listen.`;

        await db.query(
          'INSERT INTO chat_messages (session_id, role, content) VALUES ($1, $2, $3)',
          [sessionId, 'assistant', crisisResponse]
        );

        return res.json({
          userMessage: { role: 'user', content: message },
          assistantMessage: { role: 'assistant', content: crisisResponse },
          crisis: true,
          resources
        });
      }

      // Get conversation history
      const history = await db.query(
        `SELECT role, content FROM chat_messages
         WHERE session_id = $1
         ORDER BY created_at ASC
         LIMIT 20`,
        [sessionId]
      );

      // Build messages array for OpenAI
      const messages = [
        { role: 'system', content: getSystemPrompt(req.user.language, req.user.name) },
        ...history.rows.map(m => ({ role: m.role, content: m.content })),
        { role: 'user', content: message }
      ];

      // Get AI response
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages,
        max_tokens: 500,
        temperature: 0.7
      });

      const aiResponse = completion.choices[0].message.content;

      // Save messages to database
      await db.query(
        'INSERT INTO chat_messages (session_id, role, content) VALUES ($1, $2, $3)',
        [sessionId, 'user', message]
      );

      await db.query(
        'INSERT INTO chat_messages (session_id, role, content) VALUES ($1, $2, $3)',
        [sessionId, 'assistant', aiResponse]
      );

      // Update session timestamp and title if first message
      if (history.rows.length === 0) {
        const title = message.slice(0, 50) + (message.length > 50 ? '...' : '');
        await db.query(
          'UPDATE chat_sessions SET title = $1, updated_at = NOW() WHERE id = $2',
          [title, sessionId]
        );
      } else {
        await db.query(
          'UPDATE chat_sessions SET updated_at = NOW() WHERE id = $1',
          [sessionId]
        );
      }

      // Increment usage counter for free users
      if (req.user.subscription_tier === 'free') {
        await db.query(
          `UPDATE daily_usage SET chat_messages_count = chat_messages_count + 1
           WHERE user_id = $1 AND date = CURRENT_DATE`,
          [req.user.id]
        );
      }

      res.json({
        userMessage: { role: 'user', content: message },
        assistantMessage: { role: 'assistant', content: aiResponse }
      });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/chat/sessions/:id - Delete chat session
router.delete('/sessions/:id', async (req, res, next) => {
  try {
    const result = await db.query(
      'DELETE FROM chat_sessions WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json({ message: 'Session deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
