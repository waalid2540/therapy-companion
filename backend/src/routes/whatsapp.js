const express = require('express');
const router = express.Router();
const twilio = require('twilio');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// In-memory storage (replace with database in production)
const users = new Map();
const conversations = new Map();
const subscriptions = new Map();

// Constants
const FREE_MESSAGES_PER_DAY = 5;
const SUBSCRIPTION_PRICE = 5;
const STRIPE_PAYMENT_LINK = process.env.STRIPE_PAYMENT_LINK || 'https://buy.stripe.com/your-link';

// System prompt for therapy AI
const getSystemPrompt = (language, userName) => {
  const basePrompt = `You are a compassionate AI mental health companion. Your role is to:
- Listen empathetically and validate feelings
- Use CBT (Cognitive Behavioral Therapy) techniques
- Help users identify and reframe negative thoughts
- Suggest coping strategies and breathing exercises
- Be warm, non-judgmental, and supportive

IMPORTANT RULES:
- NEVER diagnose mental health conditions
- NEVER recommend specific medications
- If someone mentions suicide, self-harm, or immediate danger, provide crisis resources
- Remind users you're an AI, not a replacement for professional therapy
- Keep responses concise (2-3 sentences max for WhatsApp)
- Respond in the SAME LANGUAGE the user writes in
- Support English, Somali (Af-Soomaali), and Arabic (العربية)

${userName ? `The user's name is ${userName}.` : ''}

If user seems in crisis, respond with:
"I'm concerned about what you've shared. Please reach out to a crisis helpline:
🆘 International: befrienders.org
🇸🇴 Somalia: Contact local health services
Your life matters. ❤️"`;

  return basePrompt;
};

// Get or create user
const getUser = (phoneNumber) => {
  if (!users.has(phoneNumber)) {
    users.set(phoneNumber, {
      phone: phoneNumber,
      name: null,
      language: 'en',
      subscription: 'free',
      subscriptionExpiry: null,
      messagesUsedToday: 0,
      lastMessageDate: null,
      createdAt: new Date()
    });
  }
  return users.get(phoneNumber);
};

// Get conversation history
const getConversation = (phoneNumber) => {
  if (!conversations.has(phoneNumber)) {
    conversations.set(phoneNumber, []);
  }
  return conversations.get(phoneNumber);
};

// Add message to conversation
const addToConversation = (phoneNumber, role, content) => {
  const conversation = getConversation(phoneNumber);
  conversation.push({ role, content, timestamp: new Date() });

  // Keep last 20 messages for context
  if (conversation.length > 20) {
    conversation.shift();
  }
};

// Check if user can send message (subscription/limit check)
const canSendMessage = (user) => {
  // Premium users have unlimited
  if (user.subscription === 'premium') {
    if (user.subscriptionExpiry && new Date() > new Date(user.subscriptionExpiry)) {
      user.subscription = 'free';
    } else {
      return { allowed: true };
    }
  }

  // Reset daily count
  const today = new Date().toDateString();
  if (user.lastMessageDate !== today) {
    user.messagesUsedToday = 0;
    user.lastMessageDate = today;
  }

  if (user.messagesUsedToday >= FREE_MESSAGES_PER_DAY) {
    return {
      allowed: false,
      reason: 'limit',
      message: `⚠️ You've used your ${FREE_MESSAGES_PER_DAY} free messages today.\n\nUpgrade to Premium for unlimited access:\n👉 ${STRIPE_PAYMENT_LINK}\n\nOnly $${SUBSCRIPTION_PRICE}/month!`
    };
  }

  user.messagesUsedToday++;
  return { allowed: true };
};

// Detect language from text
const detectLanguage = (text) => {
  // Simple detection based on character sets
  if (/[\u0600-\u06FF]/.test(text)) return 'ar'; // Arabic
  if (/\b(waan|ayaa|tahay|mahadsanid|salaan)\b/i.test(text)) return 'so'; // Somali
  return 'en';
};

// Handle special commands
const handleCommand = (message, user) => {
  const lowerMsg = message.toLowerCase().trim();

  // Language selection
  if (lowerMsg === 'language' || lowerMsg === 'lang') {
    return {
      isCommand: true,
      response: `🌍 Choose your language:\n\n1️⃣ English\n2️⃣ Af-Soomaali\n3️⃣ العربية\n\nReply with 1, 2, or 3`
    };
  }

  if (['1', '2', '3'].includes(lowerMsg) && user._expectingLanguage) {
    const langs = { '1': 'en', '2': 'so', '3': 'ar' };
    const langNames = { '1': 'English', '2': 'Af-Soomaali', '3': 'العربية' };
    user.language = langs[lowerMsg];
    user._expectingLanguage = false;
    return {
      isCommand: true,
      response: `✅ Language set to ${langNames[lowerMsg]}!\n\nHow are you feeling today?`
    };
  }

  // Subscription info
  if (lowerMsg === 'subscribe' || lowerMsg === 'premium' || lowerMsg === 'upgrade') {
    return {
      isCommand: true,
      response: `🌟 *Premium Subscription*\n\n✅ Unlimited conversations\n✅ Voice messages\n✅ 24/7 support\n✅ Cancel anytime\n\n💰 Only $${SUBSCRIPTION_PRICE}/month\n\n👉 Subscribe now:\n${STRIPE_PAYMENT_LINK}`
    };
  }

  // Help
  if (lowerMsg === 'help' || lowerMsg === 'menu') {
    return {
      isCommand: true,
      response: `🧠 *Therapy Companion*\n\nI'm here to support your mental health.\n\n*Commands:*\n• "mood" - Log your mood\n• "breathe" - Breathing exercise\n• "journal" - Write your thoughts\n• "language" - Change language\n• "subscribe" - Get Premium\n• "help" - Show this menu\n\nOr just tell me how you're feeling! 💙`
    };
  }

  // Mood logging
  if (lowerMsg === 'mood') {
    return {
      isCommand: true,
      response: `How are you feeling right now?\n\n1️⃣ 😢 Very Bad\n2️⃣ 😔 Bad\n3️⃣ 😐 Okay\n4️⃣ 😊 Good\n5️⃣ 😄 Great\n\nReply with a number (1-5)`
    };
  }

  // Breathing exercise
  if (lowerMsg === 'breathe' || lowerMsg === 'breathing') {
    return {
      isCommand: true,
      response: `🧘 *Box Breathing Exercise*\n\nFollow along:\n\n1️⃣ Breathe IN... 4 seconds\n2️⃣ HOLD... 4 seconds\n3️⃣ Breathe OUT... 4 seconds\n4️⃣ HOLD... 4 seconds\n\nRepeat 4 times.\n\nHow do you feel after? 💙`
    };
  }

  // Start/greeting
  if (['hi', 'hello', 'hey', 'start', 'salaam', 'مرحبا', 'السلام'].some(g => lowerMsg.includes(g))) {
    const greetings = {
      en: `👋 Welcome to *Therapy Companion*!\n\nI'm your AI mental health support, available 24/7.\n\n🌍 Supports: English, Somali, Arabic\n\nHow are you feeling today?`,
      so: `👋 Ku soo dhawoow *Therapy Companion*!\n\nWaxaan ahay taageerada caafimaadka maskaxda, 24/7.\n\nSidee ayaad maanta dareemaysaa?`,
      ar: `👋 مرحباً بك في *رفيق العلاج*!\n\nأنا دعم الصحة النفسية الذكي، متاح 24/7.\n\nكيف تشعر اليوم؟`
    };

    const lang = detectLanguage(message);
    return {
      isCommand: true,
      response: greetings[lang] || greetings.en
    };
  }

  return { isCommand: false };
};

// Get AI response
const getAIResponse = async (phoneNumber, userMessage) => {
  const user = getUser(phoneNumber);
  const conversation = getConversation(phoneNumber);

  // Build messages for OpenAI
  const messages = [
    { role: 'system', content: getSystemPrompt(user.language, user.name) },
    ...conversation.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage }
  ];

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages,
      max_tokens: 300,
      temperature: 0.7
    });

    return completion.choices[0].message.content;
  } catch (error) {
    console.error('OpenAI error:', error);
    return "I'm having trouble responding right now. Please try again in a moment. 💙";
  }
};

// Send WhatsApp message via Twilio
const sendWhatsAppMessage = async (to, message) => {
  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

  try {
    await client.messages.create({
      body: message,
      from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
      to: `whatsapp:${to}`
    });
  } catch (error) {
    console.error('Twilio error:', error);
  }
};

// Main webhook - receives WhatsApp messages
router.post('/webhook', async (req, res) => {
  try {
    const { From, Body, MediaUrl0, MediaContentType0 } = req.body;

    // Extract phone number (remove 'whatsapp:' prefix)
    const phoneNumber = From.replace('whatsapp:', '');
    const user = getUser(phoneNumber);

    let userMessage = Body || '';
    let responseMessage = '';

    // Handle voice messages
    if (MediaContentType0 && MediaContentType0.startsWith('audio/')) {
      // Download and transcribe audio
      try {
        const transcription = await openai.audio.transcriptions.create({
          file: await fetch(MediaUrl0).then(r => r.blob()),
          model: 'whisper-1'
        });
        userMessage = transcription.text;
      } catch (error) {
        console.error('Transcription error:', error);
        responseMessage = "I couldn't understand that voice message. Could you try again or type your message?";
        await sendWhatsAppMessage(phoneNumber, responseMessage);
        return res.status(200).send('OK');
      }
    }

    // Check for commands
    const commandResult = handleCommand(userMessage, user);
    if (commandResult.isCommand) {
      await sendWhatsAppMessage(phoneNumber, commandResult.response);
      return res.status(200).send('OK');
    }

    // Check message limits
    const limitCheck = canSendMessage(user);
    if (!limitCheck.allowed) {
      await sendWhatsAppMessage(phoneNumber, limitCheck.message);
      return res.status(200).send('OK');
    }

    // Add user message to conversation
    addToConversation(phoneNumber, 'user', userMessage);

    // Get AI response
    responseMessage = await getAIResponse(phoneNumber, userMessage);

    // Add AI response to conversation
    addToConversation(phoneNumber, 'assistant', responseMessage);

    // Send response
    await sendWhatsAppMessage(phoneNumber, responseMessage);

    res.status(200).send('OK');
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Error');
  }
});

// Stripe webhook - handles subscription payments
router.post('/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('Stripe webhook error:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle subscription events
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const phoneNumber = session.metadata?.phoneNumber;

      if (phoneNumber) {
        const user = getUser(phoneNumber);
        user.subscription = 'premium';
        user.subscriptionExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

        await sendWhatsAppMessage(phoneNumber,
          `✅ *Welcome to Premium!*\n\nYour subscription is now active.\n\n🎉 You have unlimited access to:\n• Unlimited conversations\n• Voice messages\n• All exercises\n\nHow can I help you today?`
        );
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object;
      const phoneNumber = subscription.metadata?.phoneNumber;

      if (phoneNumber) {
        const user = getUser(phoneNumber);
        user.subscription = 'free';
        user.subscriptionExpiry = null;

        await sendWhatsAppMessage(phoneNumber,
          `Your premium subscription has ended.\n\nYou still have ${FREE_MESSAGES_PER_DAY} free messages per day.\n\nResubscribe anytime:\n${STRIPE_PAYMENT_LINK}`
        );
      }
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object;
      const phoneNumber = invoice.metadata?.phoneNumber;

      if (phoneNumber) {
        await sendWhatsAppMessage(phoneNumber,
          `⚠️ Your payment failed.\n\nPlease update your payment method to keep Premium access:\n${process.env.STRIPE_BILLING_PORTAL || STRIPE_PAYMENT_LINK}`
        );
      }
      break;
    }
  }

  res.status(200).json({ received: true });
});

// Health check
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'whatsapp-bot',
    timestamp: new Date().toISOString()
  });
});

// Stats endpoint (for admin)
router.get('/stats', (req, res) => {
  const totalUsers = users.size;
  const premiumUsers = Array.from(users.values()).filter(u => u.subscription === 'premium').length;
  const totalConversations = conversations.size;

  res.json({
    totalUsers,
    premiumUsers,
    freeUsers: totalUsers - premiumUsers,
    totalConversations
  });
});

module.exports = router;
