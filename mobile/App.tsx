import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View, Text, I18nManager } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import './src/i18n';
import { storage } from './src/utils/storage';
import { useAuthStore } from './src/store/authStore';

// Screens
import OnboardingScreen from './src/screens/OnboardingScreen';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import HomeScreen from './src/screens/HomeScreen';
import MoodScreen from './src/screens/MoodScreen';
import ChatScreen from './src/screens/ChatScreen';
import BreathingScreen from './src/screens/BreathingScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const AuthStack = createNativeStackNavigator();

const queryClient = new QueryClient();

// Auth Navigator
function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Signup" component={SignupScreen} />
    </AuthStack.Navigator>
  );
}

// Simple Tab Icon component
function TabIcon({ emoji }: { emoji: string }) {
  return (
    <Text style={{ fontSize: 24 }}>{emoji}</Text>
  );
}

// Main Tab Navigator
function MainTabs() {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#E5E7EB',
          paddingBottom: 8,
          paddingTop: 8,
          height: 60,
        },
        tabBarActiveTintColor: '#4F46E5',
        tabBarInactiveTintColor: '#9CA3AF',
        headerStyle: {
          backgroundColor: '#fff',
        },
        headerTitleStyle: {
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: () => <TabIcon emoji="🏠" />,
          headerShown: false,
        }}
      />
      <Tab.Screen
        name="Mood"
        component={MoodScreen}
        options={{
          tabBarLabel: t('mood.title'),
          tabBarIcon: () => <TabIcon emoji="😊" />,
          title: t('mood.logMood'),
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          tabBarLabel: t('chat.title'),
          tabBarIcon: () => <TabIcon emoji="💬" />,
          title: t('chat.title'),
        }}
      />
      <Tab.Screen
        name="Exercises"
        component={BreathingScreen}
        options={{
          tabBarLabel: t('exercises.title'),
          tabBarIcon: () => <TabIcon emoji="🧘" />,
          title: t('exercises.breathing'),
          headerShown: false,
        }}
      />
    </Tab.Navigator>
  );
}

// Root Navigator
function RootNavigator({ showOnboarding, setShowOnboarding }: any) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (showOnboarding) {
    return <OnboardingScreen onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {isAuthenticated ? (
        <Stack.Screen name="Main" component={MainTabs} />
      ) : (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const isLoading = useAuthStore((state) => state.isLoading);
  const user = useAuthStore((state) => state.user);
  const { i18n } = useTranslation();

  const [showOnboarding, setShowOnboarding] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);

  useEffect(() => {
    const init = async () => {
      // Check onboarding status
      const onboardingComplete = await storage.getItem('onboardingComplete');
      if (!onboardingComplete) {
        setShowOnboarding(true);
      }
      setCheckingOnboarding(false);

      // Check authentication
      await checkAuth();
    };

    init();
  }, []);

  // Update language when user changes
  useEffect(() => {
    if (user?.language && user.language !== i18n.language) {
      i18n.changeLanguage(user.language);
      // Enable RTL for Arabic
      I18nManager.forceRTL(user.language === 'ar');
    }
  }, [user?.language]);

  if (isLoading || checkingOnboarding) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F9FAFB' }}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <NavigationContainer>
        <StatusBar style="dark" />
        <RootNavigator
          showOnboarding={showOnboarding}
          setShowOnboarding={setShowOnboarding}
        />
      </NavigationContainer>
    </QueryClientProvider>
  );
}
