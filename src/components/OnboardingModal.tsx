import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { HabitProfileId, UserSettings } from '../types/expense';
import { HABIT_OPTIONS } from '../constants/habits';

interface OnboardingModalProps {
  visible: boolean;
  onComplete: (selectedHabits: HabitProfileId[]) => void;
  onSkip: () => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  visible,
  onComplete,
  onSkip,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  // Default selection: street_upi, commute, groceries
  const [selectedHabits, setSelectedHabits] = useState<HabitProfileId[]>([
    'street_upi',
    'commute',
    'groceries',
  ]);

  const toggleHabit = (id: HabitProfileId) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }

    if (selectedHabits.includes(id)) {
      if (selectedHabits.length <= 1) return; // Keep at least one
      setSelectedHabits(selectedHabits.filter((h) => h !== id));
    } else {
      setSelectedHabits([...selectedHabits, id]);
    }
  };

  const handleFinish = () => {
    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
    onComplete(selectedHabits);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onSkip}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeContainer}>
          <View
            style={[
              styles.content,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {/* Header Badge & Title */}
            <View style={styles.header}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentLight }]}>
                <Ionicons name="sparkles" size={20} color={colors.accent} />
              </View>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                Tailor Your Paisa
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                What do you spend on almost every day? Pick 2–4 habits to customize your 1-Tap Speed Dial:
              </Text>
            </View>

            {/* Habit Cards Scroll */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.cardsList}
            >
              {HABIT_OPTIONS.map((habit) => {
                const isSelected = selectedHabits.includes(habit.id);
                return (
                  <TouchableOpacity
                    key={habit.id}
                    style={[
                      styles.habitCard,
                      {
                        backgroundColor: isSelected
                          ? colors.accentLight
                          : colors.surfaceElevated,
                        borderColor: isSelected ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => toggleHabit(habit.id)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.cardLeft}>
                      <View
                        style={[
                          styles.emojiCircle,
                          {
                            backgroundColor: isSelected
                              ? colors.surface
                              : colors.surfaceElevated,
                          },
                        ]}
                      >
                        <Text style={styles.emojiText}>{habit.emoji}</Text>
                      </View>

                      <View style={styles.cardTextCol}>
                        <Text
                          style={[
                            styles.cardTitle,
                            {
                              color: colors.textPrimary,
                              fontWeight: isSelected ? '800' : '600',
                            },
                          ]}
                        >
                          {habit.title}
                        </Text>
                        <Text
                          style={[styles.cardSubtitle, { color: colors.textMuted }]}
                          numberOfLines={2}
                        >
                          {habit.subtitle}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.checkCircle,
                        {
                          backgroundColor: isSelected
                            ? colors.accent
                            : 'transparent',
                          borderColor: isSelected ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Bottom Actions */}
            <View style={styles.bottomBar}>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
                onPress={handleFinish}
                activeOpacity={0.8}
              >
                <Ionicons name="flash" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  Personalize My App ({selectedHabits.length} Selected) →
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={onSkip} style={styles.skipBtn}>
                <Text style={[styles.skipText, { color: colors.textMuted }]}>
                  Skip with standard defaults
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  content: {
    maxHeight: '94%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  cardsList: {
    gap: 9,
    paddingBottom: 10,
  },
  habitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  emojiCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: {
    fontSize: 20,
  },
  cardTextCol: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 13,
  },
  cardSubtitle: {
    fontSize: 10,
    marginTop: 2,
    lineHeight: 14,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    marginTop: 10,
    gap: 8,
    alignItems: 'center',
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: 16,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  skipBtn: {
    paddingVertical: 6,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
