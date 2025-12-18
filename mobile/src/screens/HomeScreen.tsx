import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/authStore';
import { moodApi, userApi } from '../services/api';

interface Props {
  navigation: any;
}

const moodEmojis = ['😢', '😔', '😐', '😊', '😄'];

export default function HomeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);

  const [recentMoods, setRecentMoods] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const [moodsRes, statsRes] = await Promise.all([
        moodApi.getAll({ limit: 7 }),
        userApi.getStats(),
      ]);
      setRecentMoods(moodsRes.data.entries);
      setStats(statsRes.data);
    } catch (error) {
      console.log('Error fetching data:', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const greeting = user?.name
    ? t('home.greeting', { name: user.name })
    : t('home.greetingDefault');

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.subGreeting}>{t('home.howAreYou')}</Text>
      </View>

      {/* Quick Mood Log */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('mood.logMood')}</Text>
        <View style={styles.moodButtons}>
          {moodEmojis.map((emoji, index) => (
            <TouchableOpacity
              key={index}
              style={styles.moodButton}
              onPress={() =>
                navigation.navigate('Mood', {
                  screen: 'LogMood',
                  params: { initialMood: index + 1 },
                })
              }
            >
              <Text style={styles.moodEmoji}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>{t('home.quickActions')}</Text>
      <View style={styles.actionsGrid}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: '#EEF2FF' }]}
          onPress={() => navigation.navigate('Chat')}
        >
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={styles.actionText}>{t('chat.title')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: '#FEF3C7' }]}
          onPress={() => navigation.navigate('Journal')}
        >
          <Text style={styles.actionIcon}>📝</Text>
          <Text style={styles.actionText}>{t('journal.title')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: '#D1FAE5' }]}
          onPress={() =>
            navigation.navigate('Exercises', { screen: 'ExerciseList' })
          }
        >
          <Text style={styles.actionIcon}>🧘</Text>
          <Text style={styles.actionText}>{t('exercises.breathing')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: '#FCE7F3' }]}
          onPress={() => navigation.navigate('Mood', { screen: 'MoodStats' })}
        >
          <Text style={styles.actionIcon}>📊</Text>
          <Text style={styles.actionText}>{t('mood.stats')}</Text>
        </TouchableOpacity>
      </View>

      {/* Streak */}
      {stats && (
        <View style={styles.streakCard}>
          <Text style={styles.streakEmoji}>🔥</Text>
          <Text style={styles.streakText}>
            {stats.current_streak > 0
              ? t('home.streak', { count: stats.current_streak })
              : t('home.noStreak')}
          </Text>
        </View>
      )}

      {/* Recent Moods */}
      {recentMoods.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>{t('home.recentMoods')}</Text>
          <View style={styles.recentMoodsRow}>
            {recentMoods.slice(0, 7).map((mood, index) => (
              <View key={mood.id || index} style={styles.recentMoodItem}>
                <Text style={styles.recentMoodEmoji}>
                  {moodEmojis[mood.mood_score - 1]}
                </Text>
                <Text style={styles.recentMoodDay}>
                  {new Date(mood.created_at).toLocaleDateString('en', {
                    weekday: 'short',
                  })}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  subGreeting: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 16,
  },
  moodButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  moodButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodEmoji: {
    fontSize: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  actionCard: {
    width: '47%',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  actionIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  streakCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  streakEmoji: {
    fontSize: 24,
    marginRight: 12,
  },
  streakText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#92400E',
  },
  recentMoodsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
  },
  recentMoodItem: {
    alignItems: 'center',
  },
  recentMoodEmoji: {
    fontSize: 24,
  },
  recentMoodDay: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
});
