export type RootStackParamList = {
  Onboarding: undefined;
  Auth: undefined;
  Main: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Mood: undefined;
  Chat: undefined;
  Journal: undefined;
  Settings: undefined;
};

export type MoodStackParamList = {
  MoodHome: undefined;
  LogMood: undefined;
  MoodHistory: undefined;
  MoodStats: undefined;
};

export type ChatStackParamList = {
  ChatHome: undefined;
  ChatSession: { sessionId: string };
};

export type ExerciseStackParamList = {
  ExerciseList: undefined;
  ExerciseDetail: { exerciseId: string };
  BreathingExercise: { exerciseId: string };
};
