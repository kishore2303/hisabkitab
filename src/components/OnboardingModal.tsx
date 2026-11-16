import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  TextInput,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { HabitProfileId, ReminderFrequency, UserSettings } from '../types/expense';
import { HABIT_OPTIONS } from '../constants/habits';
import { formatCurrency } from '../utils/formatters';
import { requestNotificationPermissions } from '../utils/notifications';

interface OnboardingModalProps {
  visible: boolean;
  onComplete: (
    selectedHabits: HabitProfileId[],
    monthlyBudget: number,
    reminderFrequency: ReminderFrequency
  ) => void;
  onSkip: () => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

interface BudgetPreset {
  id: string;
  amount: number;
  label: string;
  tagline: string;
  icon: string;
}

const BUDGET_PRESETS: BudgetPreset[] = [
  {
    id: 'starter',
    amount: 10000,
    label: '₹10,000 / mo',
    tagline: 'Student / Minimalist (~₹330 / day)',
    icon: 'school',
  },
  {
    id: 'pro',
    amount: 25000,
    label: '₹25,000 / mo',
    tagline: 'Young Professional (~₹830 / day) • Recommended',
    icon: 'briefcase',
  },
  {
    id: 'comfort',
    amount: 50000,
    label: '₹50,000 / mo',
    tagline: 'Active City Spender (~₹1,650 / day)',
    icon: 'sparkles',
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  visible,
  onComplete,
  onSkip,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  // Step 1: Habits | Step 2: Budget
  const [step, setStep] = useState<1 | 2>(1);

  // Selected habits (default: Street UPI, Commute, Groceries)
  const [selectedHabits, setSelectedHabits] = useState<HabitProfileId[]>([
    'street_upi',
    'commute',
    'groceries',
  ]);

  // Selected budget (default: ₹25,000)
  const [chosenBudget, setChosenBudget] = useState<number>(settings.monthlyBudget || 25000);
  const [customInput, setCustomInput] = useState<string>('');
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);

  // Selected reminder frequency (default: 3x_daily)
  const [reminderFreq, setReminderFreq] = useState<ReminderFrequency>(
    settings.reminderFrequency || '3x_daily'
  );

  // Remaining days calculation for live daily runway preview
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);
  const dailyAllowance = Math.round(chosenBudget / remainingDays);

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

  const handleSelectPreset = (amount: number) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
    setChosenBudget(amount);
    setIsCustomMode(false);
    setCustomInput('');
  };

  const handleCustomInputChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    setCustomInput(cleaned);
    const parsed = parseInt(cleaned, 10);
    if (!isNaN(parsed) && parsed > 0) {
      setChosenBudget(parsed);
    }
  };

  const handleNextStep = () => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}
    }
    setStep(2);
  };

  const handleBackStep = () => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
    setStep(1);
  };

  const handleSelectReminderFreq = async (rf: ReminderFrequency) => {
    setReminderFreq(rf);
    if (rf !== 'off' && Platform.OS !== 'web') {
      await requestNotificationPermissions();
    }
  };

  const handleFinish = () => {
    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
    onComplete(selectedHabits, chosenBudget, reminderFreq);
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
            {/* Step Progress Dots */}
            <View style={styles.stepIndicatorRow}>
              <View
                style={[
                  styles.stepDot,
                  { backgroundColor: step === 1 ? colors.accent : colors.surfaceElevated },
                ]}
              />
              <View
                style={[
                  styles.stepDot,
                  { backgroundColor: step === 2 ? colors.accent : colors.surfaceElevated },
                ]}
              />
            </View>

            {/* STEP 1: HABITS */}
            {step === 1 && (
              <>
                <View style={styles.header}>
                  <View style={[styles.iconWrap, { backgroundColor: colors.accentLight }]}>
                    <Ionicons name="sparkles" size={20} color={colors.accent} />
                  </View>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>
                    Tailor Your HisabKitab
                  </Text>
                  <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                    What do you spend on almost daily? Pick 2–4 habits to tailor your 1-Tap Speed Dial:
                  </Text>
                </View>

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

                <View style={styles.bottomBar}>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
                    onPress={handleNextStep}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryBtnText}>
                      Next: Set Monthly Spending Limit →
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={onSkip} style={styles.skipBtn}>
                    <Text style={[styles.skipText, { color: colors.textMuted }]}>
                      Skip with standard defaults
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* STEP 2: MONTHLY BUDGET LIMIT */}
            {step === 2 && (
              <>
                <View style={styles.header}>
                  <View style={[styles.iconWrap, { backgroundColor: colors.accentLight }]}>
                    <Ionicons name="speedometer" size={20} color={colors.accent} />
                  </View>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>
                    Monthly Spending Limit
                  </Text>
                  <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                    Set your monthly pocket limit for daily UPI, food, commute & shopping (excluding fixed rent & EMIs):
                  </Text>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.cardsList}
                >
                  {/* Presets */}
                  {BUDGET_PRESETS.map((preset) => {
                    const isSelected = !isCustomMode && chosenBudget === preset.amount;
                    return (
                      <TouchableOpacity
                        key={preset.id}
                        style={[
                          styles.presetCard,
                          {
                            backgroundColor: isSelected
                              ? colors.accentLight
                              : colors.surfaceElevated,
                            borderColor: isSelected ? colors.accent : colors.border,
                          },
                        ]}
                        onPress={() => handleSelectPreset(preset.amount)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.presetLeft}>
                          <View
                            style={[
                              styles.presetIconWrap,
                              {
                                backgroundColor: isSelected
                                  ? colors.accent
                                  : colors.borderLight,
                              },
                            ]}
                          >
                            <Ionicons
                              name={preset.icon as any}
                              size={16}
                              color={isSelected ? '#FFFFFF' : colors.textSecondary}
                            />
                          </View>
                          <View>
                            <Text
                              style={[
                                styles.presetAmountText,
                                {
                                  color: colors.textPrimary,
                                  fontWeight: isSelected ? '800' : '700',
                                },
                              ]}
                            >
                              {preset.label}
                            </Text>
                            <Text style={[styles.presetTagline, { color: colors.textMuted }]}>
                              {preset.tagline}
                            </Text>
                          </View>
                        </View>

                        <View
                          style={[
                            styles.radioCircle,
                            {
                              borderColor: isSelected ? colors.accent : colors.border,
                              backgroundColor: isSelected ? colors.accent : 'transparent',
                            },
                          ]}
                        >
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  {/* Custom Option */}
                  <TouchableOpacity
                    style={[
                      styles.presetCard,
                      {
                        backgroundColor: isCustomMode
                          ? colors.accentLight
                          : colors.surfaceElevated,
                        borderColor: isCustomMode ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => setIsCustomMode(true)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.presetLeft}>
                      <View
                        style={[
                          styles.presetIconWrap,
                          {
                            backgroundColor: isCustomMode
                              ? colors.accent
                              : colors.borderLight,
                          },
                        ]}
                      >
                        <Ionicons
                          name="create-outline"
                          size={16}
                          color={isCustomMode ? '#FFFFFF' : colors.textSecondary}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.presetAmountText,
                            { color: colors.textPrimary, fontWeight: '700' },
                          ]}
                        >
                          Custom Budget Limit
                        </Text>
                        <Text style={[styles.presetTagline, { color: colors.textMuted }]}>
                          Type any custom monthly amount
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.radioCircle,
                        {
                          borderColor: isCustomMode ? colors.accent : colors.border,
                          backgroundColor: isCustomMode ? colors.accent : 'transparent',
                        },
                      ]}
                    >
                      {isCustomMode && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>

                  {/* Custom Input Field when expanded */}
                  {isCustomMode && (
                    <View
                      style={[
                        styles.customInputWrap,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.accent },
                      ]}
                    >
                      <Text style={[styles.currencyPrefix, { color: colors.accent }]}>
                        {settings.currencySymbol}
                      </Text>
                      <TextInput
                        style={[styles.customInputField, { color: colors.textPrimary }]}
                        value={customInput}
                        onChangeText={handleCustomInputChange}
                        keyboardType="number-pad"
                        placeholder="e.g. 35000"
                        placeholderTextColor={colors.textMuted}
                        autoFocus
                      />
                    </View>
                  )}

                  {/* Daily Runway Live Preview Box */}
                  <View
                    style={[
                      styles.runwayBox,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.runwayHeaderRow}>
                      <View style={styles.runwayTitleRow}>
                        <Ionicons name="flash" size={14} color={colors.accent} />
                        <Text style={[styles.runwayTitle, { color: colors.textPrimary }]}>
                          Daily Safe Spending Pace
                        </Text>
                      </View>
                      <Text style={[styles.runwayDaysLeft, { color: colors.textMuted }]}>
                        {remainingDays} days left this month
                      </Text>
                    </View>

                    <Text style={[styles.runwayAmount, { color: colors.accent }]}>
                      {formatCurrency(dailyAllowance, settings.currencySymbol)}{' '}
                      <Text style={styles.runwayPerDay}>/ day</Text>
                    </Text>

                    <Text style={[styles.runwayNote, { color: colors.textMuted }]}>
                      We'll keep you on track every day so you never run out before month end.
                    </Text>
                  </View>

                  {/* Reminder Cadence Selection */}
                  <View
                    style={[
                      styles.runwayBox,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.runwayTitleRow}>
                      <Ionicons name="notifications-outline" size={14} color={colors.accent} />
                      <Text style={[styles.runwayTitle, { color: colors.textPrimary }]}>
                        Reminder Frequency
                      </Text>
                    </View>
                    <Text style={[styles.reminderSubtitle, { color: colors.textMuted }]}>
                      Choose how often HisabKitab pings you to log expenses:
                    </Text>

                    <View style={styles.reminderPillsRow}>
                      {[
                        {
                          id: '3x_daily' as ReminderFrequency,
                          label: '3x / Day',
                          sub: '11am • 3pm • 9pm',
                          rec: true,
                        },
                        {
                          id: 'evening_only' as ReminderFrequency,
                          label: '1x Evening',
                          sub: '9pm wrap-up',
                          rec: false,
                        },
                        {
                          id: 'off' as ReminderFrequency,
                          label: 'Silent',
                          sub: 'No pings',
                          rec: false,
                        },
                      ].map((rf) => {
                        const isSel = reminderFreq === rf.id;
                        return (
                          <TouchableOpacity
                            key={rf.id}
                            style={[
                              styles.reminderPillBtn,
                              {
                                backgroundColor: isSel ? colors.accent : colors.surface,
                                borderColor: isSel ? colors.accent : colors.border,
                              },
                            ]}
                            onPress={() => handleSelectReminderFreq(rf.id)}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.reminderPillLabel,
                                {
                                  color: isSel ? '#FFFFFF' : colors.textPrimary,
                                  fontWeight: isSel ? '800' : '600',
                                },
                              ]}
                            >
                              {rf.label}
                            </Text>
                            <Text
                              style={[
                                styles.reminderPillSub,
                                {
                                  color: isSel
                                    ? 'rgba(255,255,255,0.8)'
                                    : colors.textMuted,
                                },
                              ]}
                            >
                              {rf.sub}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </ScrollView>

                <View style={styles.bottomBar}>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
                    onPress={handleFinish}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      Start Tracking ({formatCurrency(chosenBudget, settings.currencySymbol)}/mo) 🚀
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={handleBackStep} style={styles.skipBtn}>
                    <Text style={[styles.skipText, { color: colors.textMuted }]}>
                      ← Back to Habits
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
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
  stepIndicatorRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  stepDot: {
    width: 28,
    height: 4,
    borderRadius: 2,
  },
  header: {
    alignItems: 'center',
    marginBottom: 14,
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
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  presetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  presetIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetAmountText: {
    fontSize: 14,
  },
  presetTagline: {
    fontSize: 11,
    marginTop: 2,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  customInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    marginTop: -2,
    marginBottom: 4,
  },
  currencyPrefix: {
    fontSize: 18,
    fontWeight: '800',
    marginRight: 8,
  },
  customInputField: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    padding: 0,
  },
  runwayBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginTop: 4,
  },
  runwayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  runwayTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  runwayTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  runwayDaysLeft: {
    fontSize: 11,
  },
  runwayAmount: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  runwayPerDay: {
    fontSize: 14,
    fontWeight: '600',
  },
  runwayNote: {
    fontSize: 11,
    lineHeight: 15,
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
  reminderSubtitle: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 8,
  },
  reminderPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  reminderPillBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  reminderPillLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
  reminderPillSub: {
    fontSize: 9,
    marginTop: 2,
    textAlign: 'center',
  },
});
