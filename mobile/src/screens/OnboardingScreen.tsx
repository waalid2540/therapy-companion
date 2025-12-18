import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { storage } from '../utils/storage';

interface Props {
  onComplete: () => void;
}

const { width } = Dimensions.get('window');

const slides = [
  {
    emoji: '📊',
    titleKey: 'onboarding.step1Title',
    descKey: 'onboarding.step1Desc',
    color: '#EEF2FF',
  },
  {
    emoji: '🤖',
    titleKey: 'onboarding.step2Title',
    descKey: 'onboarding.step2Desc',
    color: '#FEF3C7',
  },
  {
    emoji: '🧘',
    titleKey: 'onboarding.step3Title',
    descKey: 'onboarding.step3Desc',
    color: '#D1FAE5',
  },
];

export default function OnboardingScreen({ onComplete }: Props) {
  const { t } = useTranslation();
  const [currentIndex, setCurrentIndex] = useState(0);

  const handleNext = async () => {
    if (currentIndex < slides.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      await storage.setItem('onboardingComplete', 'true');
      onComplete();
    }
  };

  const handleSkip = async () => {
    await storage.setItem('onboardingComplete', 'true');
    onComplete();
  };

  const slide = slides[currentIndex];

  return (
    <View style={styles.container}>
      {/* Skip button */}
      <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
        <Text style={styles.skipText}>{t('common.skip')}</Text>
      </TouchableOpacity>

      {/* Content */}
      <View style={[styles.slideContainer, { backgroundColor: slide.color }]}>
        <Text style={styles.emoji}>{slide.emoji}</Text>
      </View>

      <View style={styles.textContainer}>
        <Text style={styles.title}>{t(slide.titleKey)}</Text>
        <Text style={styles.description}>{t(slide.descKey)}</Text>
      </View>

      {/* Pagination dots */}
      <View style={styles.pagination}>
        {slides.map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              index === currentIndex && styles.activeDot,
            ]}
          />
        ))}
      </View>

      {/* Next button */}
      <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
        <Text style={styles.nextButtonText}>
          {currentIndex === slides.length - 1
            ? t('onboarding.getStarted')
            : t('common.continue')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  skipButton: {
    position: 'absolute',
    top: 60,
    right: 20,
    zIndex: 10,
  },
  skipText: {
    fontSize: 16,
    color: '#6B7280',
  },
  slideContainer: {
    height: '50%',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },
  emoji: {
    fontSize: 120,
  },
  textContainer: {
    flex: 1,
    paddingHorizontal: 32,
    paddingTop: 40,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 4,
  },
  activeDot: {
    backgroundColor: '#4F46E5',
    width: 24,
  },
  nextButton: {
    backgroundColor: '#4F46E5',
    marginHorizontal: 20,
    marginBottom: 40,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  nextButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
});
