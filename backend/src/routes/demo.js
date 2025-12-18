// Demo routes - works without database for testing UI
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// In-memory storage for demo
const demoUsers = new Map();
const demoMoods = new Map();
const demoJournals = new Map();
const demoChatSessions = new Map();

// Demo user for quick testing
const demoUser = {
  id: 'demo-user-123',
  email: 'demo@test.com',
  name: 'Demo User',
  language: 'en',
  subscription_tier: 'premium'
};

// Generate token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// Auth middleware for demo
const demoAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No token' });
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = demoUsers.get(decoded.userId) || demoUser;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ===== AUTH =====
router.post('/auth/signup', async (req, res) => {
  const { email, password, name, language = 'en' } = req.body;
  const id = 'user-' + Date.now();
  const user = { id, email, name, language, subscription_tier: 'free' };
  demoUsers.set(id, user);

  res.status(201).json({
    message: 'Account created',
    user: { ...user, subscriptionTier: user.subscription_tier },
    accessToken: generateToken(id),
    refreshToken: generateToken(id)
  });
});

router.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;

  // Accept any login for demo
  const user = { ...demoUser, email };
  demoUsers.set(demoUser.id, user);

  res.json({
    message: 'Login successful',
    user: { ...user, subscriptionTier: user.subscription_tier },
    accessToken: generateToken(demoUser.id),
    refreshToken: generateToken(demoUser.id)
  });
});

router.get('/auth/me', demoAuth, (req, res) => {
  res.json({ user: { ...req.user, subscriptionTier: req.user.subscription_tier } });
});

router.post('/auth/refresh', (req, res) => {
  res.json({
    accessToken: generateToken(demoUser.id),
    refreshToken: generateToken(demoUser.id)
  });
});

// ===== MOOD =====
router.post('/mood', demoAuth, (req, res) => {
  const { moodScore, note, factors } = req.body;
  const entry = {
    id: 'mood-' + Date.now(),
    user_id: req.user.id,
    mood_score: moodScore,
    note,
    factors: factors || [],
    created_at: new Date().toISOString()
  };

  if (!demoMoods.has(req.user.id)) {
    demoMoods.set(req.user.id, []);
  }
  demoMoods.get(req.user.id).unshift(entry);

  res.status(201).json({ message: 'Mood logged', entry });
});

router.get('/mood', demoAuth, (req, res) => {
  const entries = demoMoods.get(req.user.id) || [];
  res.json({ entries, pagination: { limit: 30, offset: 0, count: entries.length } });
});

router.get('/mood/stats', demoAuth, (req, res) => {
  const entries = demoMoods.get(req.user.id) || [];
  const avg = entries.length > 0
    ? entries.reduce((sum, e) => sum + e.mood_score, 0) / entries.length
    : 0;

  res.json({
    period: 'week',
    summary: { total_entries: entries.length, average_mood: avg.toFixed(2) },
    distribution: [],
    dailyAverages: [],
    topFactors: []
  });
});

router.get('/mood/insights', demoAuth, (req, res) => {
  res.json({
    insights: [{ type: 'info', message: 'Keep logging your mood to get personalized insights!' }],
    averageMood: '3.5'
  });
});

// ===== JOURNAL =====
router.get('/journal/prompt', (req, res) => {
  const prompts = [
    "What made you smile today?",
    "What are you grateful for right now?",
    "Describe a challenge you overcame recently."
  ];
  res.json({ prompt: prompts[Math.floor(Math.random() * prompts.length)] });
});

router.post('/journal', demoAuth, (req, res) => {
  const { content, title, prompt } = req.body;
  const entry = {
    id: 'journal-' + Date.now(),
    user_id: req.user.id,
    content,
    title,
    prompt,
    created_at: new Date().toISOString()
  };

  if (!demoJournals.has(req.user.id)) {
    demoJournals.set(req.user.id, []);
  }
  demoJournals.get(req.user.id).unshift(entry);

  res.status(201).json({ message: 'Entry saved', entry });
});

router.get('/journal', demoAuth, (req, res) => {
  const entries = demoJournals.get(req.user.id) || [];
  res.json({ entries, pagination: { limit: 20, offset: 0, count: entries.length } });
});

// ===== CHAT =====
router.get('/chat/sessions', demoAuth, (req, res) => {
  const sessions = demoChatSessions.get(req.user.id) || [];
  res.json({ sessions });
});

router.post('/chat/sessions', demoAuth, (req, res) => {
  const session = {
    id: 'session-' + Date.now(),
    user_id: req.user.id,
    title: 'New Chat',
    messages: [],
    created_at: new Date().toISOString()
  };

  if (!demoChatSessions.has(req.user.id)) {
    demoChatSessions.set(req.user.id, []);
  }
  demoChatSessions.get(req.user.id).unshift(session);

  res.status(201).json({ session });
});

router.get('/chat/sessions/:id', demoAuth, (req, res) => {
  const sessions = demoChatSessions.get(req.user.id) || [];
  const session = sessions.find(s => s.id === req.params.id);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({ session, messages: session.messages || [] });
});

router.post('/chat/sessions/:id/messages', demoAuth, (req, res) => {
  const { message } = req.body;
  const sessions = demoChatSessions.get(req.user.id) || [];
  const session = sessions.find(s => s.id === req.params.id);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  // Demo AI responses
  const aiResponses = [
    "I hear you. It sounds like you're going through a lot right now. Would you like to tell me more about what's on your mind?",
    "Thank you for sharing that with me. Your feelings are valid. What do you think might help you feel a bit better today?",
    "That's a really thoughtful observation. Self-reflection is an important step. How does recognizing this make you feel?",
    "I'm here to support you. Remember, it's okay to take things one step at a time. What's one small thing you could do for yourself right now?"
  ];

  const aiResponse = aiResponses[Math.floor(Math.random() * aiResponses.length)];

  session.messages = session.messages || [];
  session.messages.push({ role: 'user', content: message, created_at: new Date().toISOString() });
  session.messages.push({ role: 'assistant', content: aiResponse, created_at: new Date().toISOString() });

  res.json({
    userMessage: { role: 'user', content: message },
    assistantMessage: { role: 'assistant', content: aiResponse }
  });
});

// ===== EXERCISES =====
router.get('/exercises', demoAuth, (req, res) => {
  res.json({
    exercises: {
      breathing: [
        { id: 'box-breathing', name: 'Box Breathing', description: 'Breathe in for 4s, hold 4s, out 4s, hold 4s', duration: 240, locked: false },
        { id: '478-breathing', name: '4-7-8 Breathing', description: 'Relaxing breath for sleep', duration: 180, locked: false }
      ],
      grounding: [
        { id: '54321-grounding', name: '5-4-3-2-1 Grounding', description: 'Use your senses to ground yourself', duration: 300, locked: false }
      ]
    }
  });
});

router.get('/exercises/:id', demoAuth, (req, res) => {
  res.json({
    exercise: {
      id: req.params.id,
      name: 'Box Breathing',
      description: 'Breathe in for 4 seconds, hold for 4, out for 4, hold for 4.',
      duration: 240,
      pattern: { inhale: 4, hold1: 4, exhale: 4, hold2: 4 }
    }
  });
});

router.post('/exercises/:id/complete', demoAuth, (req, res) => {
  res.status(201).json({ message: 'Exercise completed!' });
});

// ===== USER =====
router.get('/user/profile', demoAuth, (req, res) => {
  res.json({ profile: req.user });
});

router.get('/user/stats', demoAuth, (req, res) => {
  res.json({
    total_moods: (demoMoods.get(req.user.id) || []).length,
    total_journals: (demoJournals.get(req.user.id) || []).length,
    total_chat_messages: 0,
    total_exercises: 0,
    current_streak: 1
  });
});

router.get('/user/usage', demoAuth, (req, res) => {
  res.json({
    tier: 'premium',
    limits: { chatMessagesPerDay: -1, journalEntriesPerWeek: -1 },
    todayUsage: { chat_messages_count: 0, journal_entries_count: 0 }
  });
});

module.exports = router;
