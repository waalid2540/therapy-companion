# Therapy Companion App

AI-powered mental health companion app with mood tracking, journaling, AI chat therapy, and guided exercises. Built for iOS and Android.

## Tech Stack

- **Frontend:** React Native + Expo
- **Backend:** Node.js + Express
- **Database:** PostgreSQL (Render)
- **AI:** OpenAI GPT-4o
- **Auth:** JWT

## Project Structure

```
therapy-companion/
├── backend/           # Node.js API
│   ├── src/
│   │   ├── routes/    # API endpoints
│   │   ├── middleware/# Auth, rate limiting
│   │   ├── config/    # Database config
│   │   └── utils/     # Crisis detection, etc.
│   └── package.json
│
└── mobile/            # React Native app
    ├── src/
    │   ├── screens/   # App screens
    │   ├── components/# Reusable components
    │   ├── services/  # API client
    │   ├── store/     # Zustand state
    │   └── i18n/      # Translations (EN/SO/AR)
    └── package.json
```

## Quick Start

### 1. Set Up Database (Render)

1. Go to [render.com](https://render.com) and create account
2. Create new PostgreSQL database
3. Copy the External Database URL

### 2. Set Up Backend

```bash
cd backend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env with your values:
# - DATABASE_URL (from Render)
# - JWT_SECRET (generate random string)
# - OPENAI_API_KEY (from OpenAI)
```

```bash
# Run database migrations
npm run migrate

# Start development server
npm run dev
```

### 3. Deploy Backend to Render

1. Push code to GitHub
2. On Render, create new Web Service
3. Connect your GitHub repo
4. Set environment variables
5. Deploy!

### 4. Set Up Mobile App

```bash
cd mobile

# Install dependencies
npm install

# Update API URL in src/services/api.ts
# Change API_URL to your Render backend URL

# Start Expo
npx expo start
```

### 5. Test on Device

- **iOS:** Scan QR code with Camera app
- **Android:** Scan QR code with Expo Go app

## Environment Variables

### Backend (.env)

```env
DATABASE_URL=postgresql://user:pass@host:5432/db
JWT_SECRET=your-secret-key-here
OPENAI_API_KEY=sk-your-openai-key
PORT=3000
NODE_ENV=development
```

### Mobile

Update `src/services/api.ts`:
```typescript
const API_URL = 'https://your-app.onrender.com/api';
```

## API Endpoints

### Auth
- `POST /api/auth/signup` - Create account
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh token
- `GET /api/auth/me` - Get current user

### Mood
- `POST /api/mood` - Log mood
- `GET /api/mood` - Get mood history
- `GET /api/mood/stats` - Get statistics
- `GET /api/mood/insights` - Get AI insights

### Chat
- `GET /api/chat/sessions` - List chat sessions
- `POST /api/chat/sessions` - Create session
- `GET /api/chat/sessions/:id` - Get messages
- `POST /api/chat/sessions/:id/messages` - Send message

### Journal
- `GET /api/journal/prompt` - Get writing prompt
- `POST /api/journal` - Create entry
- `GET /api/journal` - List entries
- `PUT /api/journal/:id` - Update entry

### Exercises
- `GET /api/exercises` - List exercises
- `GET /api/exercises/:id` - Get exercise
- `POST /api/exercises/:id/complete` - Log completion

## Building for Production

### iOS

1. Get Apple Developer account ($99/year)
2. Configure app.json with your bundle identifier
3. Build:
```bash
npx expo build:ios
# or with EAS
npx eas build --platform ios
```

### Android

1. Get Google Play Console account ($25)
2. Configure app.json with your package name
3. Build:
```bash
npx expo build:android
# or with EAS
npx eas build --platform android
```

## Features

### Free Tier
- 5 AI chat messages/day
- 3 journal entries/week
- Basic mood tracking
- 2 breathing exercises

### Premium ($9.99/mo)
- Unlimited AI chat
- Unlimited journaling
- All exercises
- Advanced insights

## Languages

- English (en)
- Somali (so)
- Arabic (ar) - with RTL support

## Safety Features

- Crisis keyword detection
- Emergency resources display
- No diagnosis functionality
- Privacy-first design

## Next Steps

1. Add RevenueCat for subscriptions
2. Implement teletherapy booking
3. Add push notifications
4. Create therapist dashboard

## Support

For issues, contact: [your-email]
