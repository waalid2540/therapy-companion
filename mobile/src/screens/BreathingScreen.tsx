import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { exercisesApi } from '../services/api';

interface Props {
  navigation: any;
  route: any;
}

type BreathPhase = 'inhale' | 'hold1' | 'exhale' | 'hold2';

const phaseLabels: Record<string, Record<BreathPhase, string>> = {
  en: { inhale: 'Breathe In', hold1: 'Hold', exhale: 'Breathe Out', hold2: 'Hold' },
  so: { inhale: 'Neefso', hold1: 'Hay', exhale: 'Ka neefso', hold2: 'Hay' },
  ar: { inhale: 'شهيق', hold1: 'احبس', exhale: 'زفير', hold2: 'احبس' },
};

// Default box breathing pattern
const defaultPattern = { inhale: 4, hold1: 4, exhale: 4, hold2: 4 };

export default function BreathingScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const exerciseId = route.params?.exerciseId || 'box-breathing';

  const [pattern, setPattern] = useState(defaultPattern);
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<BreathPhase>('inhale');
  const [timeLeft, setTimeLeft] = useState(pattern.inhale);
  const [cyclesCompleted, setCyclesCompleted] = useState(0);
  const [totalTime, setTotalTime] = useState(0);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(0.5)).current;

  // Load exercise pattern
  useEffect(() => {
    const loadExercise = async () => {
      try {
        const response = await exercisesApi.getOne(exerciseId);
        if (response.data.exercise.pattern) {
          setPattern(response.data.exercise.pattern);
          setTimeLeft(response.data.exercise.pattern.inhale);
        }
      } catch (error) {
        console.log('Using default pattern');
      }
    };
    loadExercise();
  }, [exerciseId]);

  // Animation loop
  useEffect(() => {
    if (!isActive) return;

    const phaseDurations: Record<BreathPhase, number> = {
      inhale: pattern.inhale,
      hold1: pattern.hold1,
      exhale: pattern.exhale,
      hold2: pattern.hold2,
    };

    // Animate based on phase
    if (phase === 'inhale') {
      Animated.timing(scaleAnim, {
        toValue: 1.5,
        duration: pattern.inhale * 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start();
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: pattern.inhale * 1000,
        useNativeDriver: true,
      }).start();
    } else if (phase === 'exhale') {
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: pattern.exhale * 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start();
      Animated.timing(opacityAnim, {
        toValue: 0.5,
        duration: pattern.exhale * 1000,
        useNativeDriver: true,
      }).start();
    }

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // Move to next phase
          const phases: BreathPhase[] = ['inhale', 'hold1', 'exhale', 'hold2'];
          const currentIndex = phases.indexOf(phase);
          const nextIndex = (currentIndex + 1) % phases.length;
          const nextPhase = phases[nextIndex];

          // Skip phases with 0 duration
          if (phaseDurations[nextPhase] === 0) {
            const skipIndex = (nextIndex + 1) % phases.length;
            setPhase(phases[skipIndex]);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            return phaseDurations[phases[skipIndex]];
          }

          setPhase(nextPhase);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

          // Count cycles
          if (nextPhase === 'inhale') {
            setCyclesCompleted((c) => c + 1);
          }

          return phaseDurations[nextPhase];
        }
        return prev - 1;
      });

      setTotalTime((t) => t + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, phase, pattern]);

  const toggleExercise = () => {
    if (isActive) {
      // Stop and save
      setIsActive(false);
      if (totalTime > 10) {
        exercisesApi.complete(exerciseId, totalTime).catch(console.log);
      }
    } else {
      // Start
      setIsActive(true);
      setPhase('inhale');
      setTimeLeft(pattern.inhale);
      setCyclesCompleted(0);
      setTotalTime(0);
      scaleAnim.setValue(1);
      opacityAnim.setValue(0.5);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const labels = phaseLabels[i18n.language] || phaseLabels.en;

  return (
    <View style={styles.container}>
      {/* Circle Animation */}
      <View style={styles.circleContainer}>
        <Animated.View
          style={[
            styles.circle,
            {
              transform: [{ scale: scaleAnim }],
              opacity: opacityAnim,
            },
          ]}
        />
        <View style={styles.innerContent}>
          <Text style={styles.phaseText}>{labels[phase]}</Text>
          <Text style={styles.timerText}>{timeLeft}</Text>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{cyclesCompleted}</Text>
          <Text style={styles.statLabel}>Cycles</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>
            {Math.floor(totalTime / 60)}:{(totalTime % 60).toString().padStart(2, '0')}
          </Text>
          <Text style={styles.statLabel}>Time</Text>
        </View>
      </View>

      {/* Control Button */}
      <TouchableOpacity
        style={[styles.controlButton, isActive && styles.stopButton]}
        onPress={toggleExercise}
      >
        <Text style={styles.controlButtonText}>
          {isActive ? 'Stop' : t('exercises.start')}
        </Text>
      </TouchableOpacity>

      {/* Pattern Info */}
      <Text style={styles.patternText}>
        {pattern.inhale}-{pattern.hold1}-{pattern.exhale}-{pattern.hold2}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  circleContainer: {
    width: 250,
    height: 250,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  circle: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#4F46E5',
  },
  innerContent: {
    alignItems: 'center',
  },
  phaseText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  timerText: {
    fontSize: 64,
    fontWeight: 'bold',
    color: '#fff',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 40,
    marginBottom: 40,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabel: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
  controlButton: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 30,
    marginBottom: 20,
  },
  stopButton: {
    backgroundColor: '#EF4444',
  },
  controlButtonText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
  },
  patternText: {
    fontSize: 14,
    color: '#6B7280',
  },
});
