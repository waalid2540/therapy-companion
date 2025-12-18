import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { moodApi } from '../services/api';

interface Props {
  navigation: any;
  route: any;
}

const moodEmojis = ['😢', '😔', '😐', '😊', '😄'];
const moodColors = ['#FEE2E2', '#FED7AA', '#FEF3C7', '#D1FAE5', '#CFFAFE'];

const factorOptions = [
  { id: 'work', emoji: '💼' },
  { id: 'sleep', emoji: '😴' },
  { id: 'exercise', emoji: '🏃' },
  { id: 'family', emoji: '👨‍👩‍👧' },
  { id: 'health', emoji: '🏥' },
  { id: 'social', emoji: '👥' },
  { id: 'weather', emoji: '🌤️' },
  { id: 'stress', emoji: '😰' },
];

export default function MoodScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const initialMood = route.params?.initialMood || 3;

  const [selectedMood, setSelectedMood] = useState(initialMood);
  const [note, setNote] = useState('');
  const [selectedFactors, setSelectedFactors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const handleMoodSelect = (mood: number) => {
    setSelectedMood(mood);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const toggleFactor = (factorId: string) => {
    setSelectedFactors((prev) =>
      prev.includes(factorId)
        ? prev.filter((f) => f !== factorId)
        : [...prev, factorId]
    );
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await moodApi.create({
        moodScore: selectedMood,
        note: note.trim() || undefined,
        factors: selectedFactors.length > 0 ? selectedFactors : undefined,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(t('mood.saved'), '', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      Alert.alert(t('common.error'), error.response?.data?.error || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Mood Selection */}
      <Text style={styles.question}>{t('mood.howFeeling')}</Text>

      <View style={styles.moodContainer}>
        {moodEmojis.map((emoji, index) => {
          const mood = index + 1;
          const isSelected = selectedMood === mood;

          return (
            <TouchableOpacity
              key={mood}
              style={[
                styles.moodButton,
                isSelected && { backgroundColor: moodColors[index] },
              ]}
              onPress={() => handleMoodSelect(mood)}
            >
              <Text style={[styles.moodEmoji, isSelected && styles.selectedEmoji]}>
                {emoji}
              </Text>
              <Text
                style={[styles.moodLabel, isSelected && styles.selectedLabel]}
              >
                {t(`mood.moods.${mood}`)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Factors */}
      <Text style={styles.sectionTitle}>{t('mood.factors')}</Text>
      <View style={styles.factorsContainer}>
        {factorOptions.map((factor) => {
          const isSelected = selectedFactors.includes(factor.id);
          return (
            <TouchableOpacity
              key={factor.id}
              style={[styles.factorButton, isSelected && styles.factorSelected]}
              onPress={() => toggleFactor(factor.id)}
            >
              <Text style={styles.factorEmoji}>{factor.emoji}</Text>
              <Text
                style={[styles.factorText, isSelected && styles.factorTextSelected]}
              >
                {t(`mood.factorOptions.${factor.id}`)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Note */}
      <Text style={styles.sectionTitle}>{t('mood.addNote')}</Text>
      <TextInput
        style={styles.noteInput}
        placeholder={t('mood.addNote')}
        placeholderTextColor="#9CA3AF"
        value={note}
        onChangeText={setNote}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
      />

      {/* Save Button */}
      <TouchableOpacity
        style={[styles.saveButton, loading && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.saveButtonText}>{t('mood.save')}</Text>
        )}
      </TouchableOpacity>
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
  question: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 24,
  },
  moodContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  moodButton: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    minWidth: 60,
  },
  moodEmoji: {
    fontSize: 36,
    marginBottom: 4,
  },
  selectedEmoji: {
    fontSize: 44,
  },
  moodLabel: {
    fontSize: 11,
    color: '#6B7280',
    textAlign: 'center',
  },
  selectedLabel: {
    fontWeight: '600',
    color: '#1F2937',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  factorsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  factorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  factorSelected: {
    backgroundColor: '#EEF2FF',
    borderColor: '#4F46E5',
  },
  factorEmoji: {
    fontSize: 16,
    marginRight: 6,
  },
  factorText: {
    fontSize: 14,
    color: '#6B7280',
  },
  factorTextSelected: {
    color: '#4F46E5',
    fontWeight: '500',
  },
  noteInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1F2937',
    minHeight: 100,
    marginBottom: 24,
  },
  saveButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});
