import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  Switch,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { Expense, ReminderFrequency, UserSettings } from '../types/expense';
import { exportExpensesToCsv } from '../utils/storage';
import {
  sendTestNotificationNow,
  requestNotificationPermissions,
} from '../utils/notifications';
import {
  isUpiAutoCaptureSupported,
  isUpiListenerPermissionGranted,
  openUpiListenerSettings,
  SAMPLE_UPI_NOTIFICATIONS,
} from '../utils/upiListenerService';
import { RawUpiNotification } from '../utils/upiNotificationParser';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  settings: UserSettings;
  onUpdateSettings: (newSettings: UserSettings) => void;
  expenses: Expense[];
  onResetAllData: () => void;
  onOpenSavedVault?: () => void;
  onOpenInsights?: () => void;
  onOpenEveningSweep?: () => void;
  onOpenOnboarding?: () => void;
  onSimulateUpiNotification?: (notif: RawUpiNotification) => void;
  theme?: 'dark' | 'light';
}

const CURRENCIES = [
  { symbol: '₹', code: 'INR', label: 'Indian Rupee (₹)' },
  { symbol: '$', code: 'USD', label: 'US Dollar ($)' },
  { symbol: '€', code: 'EUR', label: 'Euro (€)' },
  { symbol: '£', code: 'GBP', label: 'British Pound (£)' },
  { symbol: 'AED', code: 'AED', label: 'UAE Dirham (AED)' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  settings,
  onUpdateSettings,
  expenses,
  onResetAllData,
  onOpenSavedVault,
  onOpenInsights,
  onOpenEveningSweep,
  onOpenOnboarding,
  onSimulateUpiNotification,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [budgetInput, setBudgetInput] = useState(
    settings.monthlyBudget.toString()
  );
  const [selectedCurrency, setSelectedCurrency] = useState(
    settings.currencySymbol
  );
  const [haptics, setHaptics] = useState(settings.enableHaptics);
  const [reminderFreq, setReminderFreq] = useState<ReminderFrequency>(
    settings.reminderFrequency || '3x_daily'
  );
  const [csvPreview, setCsvPreview] = useState<string | null>(null);
  const [testingNotification, setTestingNotification] = useState(false);
  const [upiListenerGranted, setUpiListenerGranted] = useState(false);
  const upiSupported = isUpiAutoCaptureSupported();

  useEffect(() => {
    if (visible && upiSupported) {
      isUpiListenerPermissionGranted().then(setUpiListenerGranted);
    }
  }, [visible, upiSupported]);

  const handleSelectReminderFreq = async (freq: ReminderFrequency) => {
    setReminderFreq(freq);
    if (freq !== 'off' && Platform.OS !== 'web') {
      const granted = await requestNotificationPermissions();
      if (!granted) {
        Alert.alert(
          'Notification Permission Needed',
          'Please allow notifications in your phone Settings so HisabKitab can deliver your chosen reminder pings.',
          [{ text: 'OK' }]
        );
      }
    }
  };

  const handleSendTestNotification = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Push Notifications', 'Daily reminders trigger on your mobile device (Android & iOS).');
      return;
    }

    try {
      setTestingNotification(true);
      const res = await sendTestNotificationNow();
      setTestingNotification(false);

      if (res.permissionDenied) {
        Alert.alert(
          'Notifications Blocked',
          'Notifications are disabled for HisabKitab in system settings. Please enable them in Settings > Apps > HisabKitab > Notifications.',
          [{ text: 'OK' }]
        );
      } else if (res.success) {
        Alert.alert(
          'Test Reminder Sent! 🔔',
          'Check your notification drawer or lock screen. A test reminder was delivered. Daily reminder pings are verified and working!',
          [{ text: 'Great!' }]
        );
      } else {
        Alert.alert('Could Not Send', 'Unable to schedule test notification on this device.');
      }
    } catch {
      setTestingNotification(false);
      Alert.alert('Error', 'An unexpected error occurred while scheduling the test notification.');
    }
  };

  const handleSaveSettings = () => {
    const parsedBudget = parseFloat(budgetInput) || settings.monthlyBudget;
    onUpdateSettings({
      ...settings,
      monthlyBudget: parsedBudget,
      currencySymbol: selectedCurrency,
      enableHaptics: haptics,
      reminderFrequency: reminderFreq,
    });
    onClose();
  };

  const handleExportCsv = () => {
    const csv = exportExpensesToCsv(expenses);
    setCsvPreview(csv);
    Alert.alert(
      'Data Export Ready',
      `Exported ${expenses.length} transactions in CSV format. Complete privacy: your data never touches any remote server.`
    );
  };

  const handleConfirmReset = () => {
    Alert.alert(
      'Reset All Data?',
      'This will delete all recorded expenses and restore initial settings. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Everything',
          style: 'destructive',
          onPress: () => {
            onResetAllData();
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeContainer}>
          <View
            style={[
              styles.content,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <Ionicons name="settings" size={18} color={colors.accent} />
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                  Settings & Tools
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Feature Shortcuts Grid */}
              <View style={styles.shortcutsGrid}>
                {onOpenOnboarding && (
                  <TouchableOpacity
                    style={[styles.shortcutCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.accent }]}
                    onPress={() => {
                      onClose();
                      onOpenOnboarding();
                    }}
                  >
                    <View style={[styles.shortcutIconWrap, { backgroundColor: colors.accentLight }]}>
                      <Ionicons name="sparkles" size={16} color={colors.accent} />
                    </View>
                    <View>
                      <Text style={[styles.shortcutCardTitle, { color: colors.accent }]}>
                        Customize Habits & Budget Limit
                      </Text>
                      <Text style={[styles.shortcutCardSub, { color: colors.textMuted }]}>
                        Re-tailor Speed Dial and monthly spending limit
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}

                {onOpenInsights && (
                  <TouchableOpacity
                    style={[styles.shortcutCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    onPress={() => {
                      onClose();
                      onOpenInsights();
                    }}
                  >
                    <View style={[styles.shortcutIconWrap, { backgroundColor: colors.infoLight }]}>
                      <Ionicons name="pie-chart" size={16} color={colors.info} />
                    </View>
                    <View>
                      <Text style={[styles.shortcutCardTitle, { color: colors.textPrimary }]}>
                        Insights & The Chai Index
                      </Text>
                      <Text style={[styles.shortcutCardSub, { color: colors.textMuted }]}>
                        Micro-leaks breakdown & charts
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}

                {onOpenSavedVault && (
                  <TouchableOpacity
                    style={[styles.shortcutCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    onPress={() => {
                      onClose();
                      onOpenSavedVault();
                    }}
                  >
                    <View style={[styles.shortcutIconWrap, { backgroundColor: colors.accentLight }]}>
                      <Ionicons name="trophy" size={16} color={colors.accent} />
                    </View>
                    <View>
                      <Text style={[styles.shortcutCardTitle, { color: colors.textPrimary }]}>
                        Impulse Savings Vault
                      </Text>
                      <Text style={[styles.shortcutCardSub, { color: colors.textMuted }]}>
                        Track avoided temptations & wins
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}

                {onOpenEveningSweep && (
                  <TouchableOpacity
                    style={[styles.shortcutCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    onPress={() => {
                      onClose();
                      onOpenEveningSweep();
                    }}
                  >
                    <View style={[styles.shortcutIconWrap, { backgroundColor: colors.warningLight }]}>
                      <Ionicons name="moon" size={16} color={colors.warning} />
                    </View>
                    <View>
                      <Text style={[styles.shortcutCardTitle, { color: colors.textPrimary }]}>
                        Evening 30s Check-in
                      </Text>
                      <Text style={[styles.shortcutCardSub, { color: colors.textMuted }]}>
                        Daily bedtime wrap-up ritual
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Free & Local Banner */}
              <View
                style={[
                  styles.privacyBanner,
                  { backgroundColor: colors.accentLight, borderColor: colors.accent },
                ]}
              >
                <Ionicons name="shield-checkmark" size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.privacyTitle, { color: colors.accent }]}>
                    100% Free & Offline-First
                  </Text>
                  <Text style={[styles.privacySub, { color: colors.textPrimary }]}>
                    Zero subscriptions. Zero tracking. All data is saved on your device's secure storage.
                  </Text>
                </View>
              </View>

              {/* Currency Picker */}
              <View style={styles.settingSection}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  CURRENCY
                </Text>
                <View style={styles.currencyRow}>
                  {CURRENCIES.map((c) => {
                    const isSelected = selectedCurrency === c.symbol;
                    return (
                      <TouchableOpacity
                        key={c.code}
                        style={[
                          styles.currencyBtn,
                          {
                            backgroundColor: isSelected
                              ? colors.accent
                              : colors.surfaceElevated,
                            borderColor: isSelected ? colors.accent : colors.border,
                          },
                        ]}
                        onPress={() => setSelectedCurrency(c.symbol)}
                      >
                        <Text
                          style={[
                            styles.currencyText,
                            {
                              color: isSelected ? '#FFFFFF' : colors.textPrimary,
                              fontWeight: isSelected ? '700' : '500',
                            },
                          ]}
                        >
                          {c.symbol} {c.code}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Monthly Budget */}
              <View style={styles.settingSection}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  MONTHLY BUDGET TARGET ({selectedCurrency})
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                  keyboardType="numeric"
                  value={budgetInput}
                  onChangeText={setBudgetInput}
                  placeholder="25000"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              {/* Reminder Cadence */}
              <View style={styles.settingSection}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  LOGGING REMINDERS & ALERTS
                </Text>
                <View style={styles.reminderOptionsCol}>
                  {[
                    {
                      id: '3x_daily' as ReminderFrequency,
                      title: '3x / Day (Paced)',
                      subtitle: '11:00 AM coffee • 3:00 PM lunch • 9:00 PM wrap-up',
                      badge: 'Recommended',
                      icon: 'notifications',
                    },
                    {
                      id: 'evening_only' as ReminderFrequency,
                      title: '1x Bedtime Sweep Only',
                      subtitle: '9:00 PM evening 30-sec wrap-up ritual (Zero daytime alerts)',
                      icon: 'moon',
                    },
                    {
                      id: 'off' as ReminderFrequency,
                      title: 'Silent / Off',
                      subtitle: 'No reminder pings. Log expenses manually whenever you want',
                      icon: 'notifications-off',
                    },
                  ].map((opt) => {
                    const isSelected = reminderFreq === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[
                          styles.reminderCard,
                          {
                            backgroundColor: isSelected ? colors.accentLight : colors.surfaceElevated,
                            borderColor: isSelected ? colors.accent : colors.border,
                          },
                        ]}
                        onPress={() => handleSelectReminderFreq(opt.id)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.reminderCardLeft}>
                          <View
                            style={[
                              styles.reminderIconWrap,
                              { backgroundColor: isSelected ? colors.accent : colors.borderLight },
                            ]}
                          >
                            <Ionicons
                              name={opt.icon as any}
                              size={16}
                              color={isSelected ? '#FFFFFF' : colors.textSecondary}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={styles.reminderTitleRow}>
                              <Text
                                style={[
                                  styles.reminderCardTitle,
                                  {
                                    color: colors.textPrimary,
                                    fontWeight: isSelected ? '800' : '600',
                                  },
                                ]}
                              >
                                {opt.title}
                              </Text>
                              {opt.badge && (
                                <View style={[styles.recBadge, { backgroundColor: colors.accent }]}>
                                  <Text style={styles.recBadgeText}>{opt.badge}</Text>
                                </View>
                              )}
                            </View>
                            <Text style={[styles.reminderCardSub, { color: colors.textMuted }]}>
                              {opt.subtitle}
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

                  {reminderFreq !== 'off' && (
                    <TouchableOpacity
                      style={[
                        styles.testReminderBtn,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderLight,
                        },
                      ]}
                      onPress={handleSendTestNotification}
                      activeOpacity={0.7}
                      disabled={testingNotification}
                    >
                      <Ionicons
                        name="notifications-outline"
                        size={15}
                        color={colors.accent}
                      />
                      <Text style={[styles.testReminderBtnText, { color: colors.accent }]}>
                        {testingNotification
                          ? 'Scheduling test ping...'
                          : '🔔 Send Test Reminder Now'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Haptic Toggle */}
              <View style={[styles.toggleRow, { borderBottomColor: colors.borderLight }]}>
                <View>
                  <Text style={[styles.toggleLabel, { color: colors.textPrimary }]}>
                    Haptic Feedback
                  </Text>
                  <Text style={[styles.toggleSub, { color: colors.textMuted }]}>
                    Tactile clicks on speed dial and numpad
                  </Text>
                </View>
                <Switch
                  value={haptics}
                  onValueChange={setHaptics}
                  trackColor={{ false: colors.surfaceElevated, true: colors.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {/* Auto-Capture GPay & PhonePe (Android Notification Listener) */}
              <View style={styles.settingSection}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  LIVE GPAY / PHONEPE AUTO-CAPTURE (BETA)
                </Text>
                <View
                  style={[
                    styles.upiCard,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.upiTopRow}>
                    <View style={styles.upiLeft}>
                      <Ionicons
                        name="flash"
                        size={18}
                        color={upiListenerGranted ? colors.safe : colors.accent}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.upiTitle, { color: colors.textPrimary }]}>
                          Real-Time UPI Listener
                        </Text>
                        <Text style={[styles.upiSub, { color: colors.textSecondary }]}>
                          {upiSupported
                            ? upiListenerGranted
                              ? 'Active — auto-logging GPay, PhonePe, Paytm & Bank alerts'
                              : 'Grant Android Notification Access to auto-log payments'
                            : 'Requires Android EAS/native build (not available in Expo Go / Web)'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.upiBtnRow}>
                    {upiSupported && (
                      <TouchableOpacity
                        style={[
                          styles.upiBtn,
                          {
                            backgroundColor: upiListenerGranted
                              ? colors.safeLight
                              : colors.accent,
                          },
                        ]}
                        onPress={() => {
                          if (upiListenerGranted) {
                            openUpiListenerSettings();
                            return;
                          }
                          Alert.alert(
                            'Notification Access Disclosure',
                            'HisabKitab only reads payment notifications from GPay, PhonePe, Paytm, BHIM, CRED, Amazon Pay, and Bank SMS to auto-log transactions.\n\nAll notification data is processed 100% on your device and is never uploaded or shared.',
                            [
                              { text: 'Not Now', style: 'cancel' },
                              {
                                text: 'I Understand, Open Settings',
                                onPress: () => {
                                  openUpiListenerSettings();
                                },
                              },
                            ]
                          );
                        }}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.upiBtnText,
                            { color: upiListenerGranted ? colors.safe : '#FFFFFF' },
                          ]}
                        >
                          {upiListenerGranted ? 'Access Granted' : 'Enable Access'}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {onSimulateUpiNotification && (
                      <TouchableOpacity
                        style={[
                          styles.upiBtn,
                          {
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                          },
                        ]}
                        onPress={() => {
                          const sample =
                            SAMPLE_UPI_NOTIFICATIONS[
                              Math.floor(Math.random() * SAMPLE_UPI_NOTIFICATIONS.length)
                            ];
                          onSimulateUpiNotification({
                            ...sample,
                            timestamp: Date.now(),
                          });
                        }}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.upiBtnText, { color: colors.accent }]}>
                          Test Auto-Log
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>

              {/* Export CSV */}
              <View style={styles.settingSection}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  DATA OWNERSHIP & BACKUP
                </Text>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                  onPress={handleExportCsv}
                >
                  <Ionicons name="download-outline" size={18} color={colors.accent} />
                  <Text style={[styles.actionBtnText, { color: colors.accent }]}>
                    Export All Activity to CSV ({expenses.length} records)
                  </Text>
                </TouchableOpacity>

                {csvPreview && (
                  <View
                    style={[
                      styles.csvBox,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.csvText, { color: colors.textSecondary }]}>
                      {csvPreview}
                    </Text>
                  </View>
                )}
              </View>

              {/* Reset Data */}
              <View style={[styles.settingSection, { marginTop: 10 }]}>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.dangerLight, borderColor: colors.danger },
                  ]}
                  onPress={handleConfirmReset}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  <Text style={[styles.actionBtnText, { color: colors.danger }]}>
                    Reset & Clear All Data
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            {/* Save Button */}
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.accent }]}
              onPress={handleSaveSettings}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnText}>Save Preferences</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  content: {
    maxHeight: '90%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutsGrid: {
    gap: 8,
    marginBottom: 16,
  },
  shortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  shortcutIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutCardTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  shortcutCardSub: {
    fontSize: 11,
    marginTop: 1,
  },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  privacyTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  privacySub: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 16,
  },
  settingSection: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  currencyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  currencyText: {
    fontSize: 12,
  },
  textInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '600',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    marginBottom: 16,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  toggleSub: {
    fontSize: 11,
    marginTop: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  csvBox: {
    marginTop: 10,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    maxHeight: 120,
  },
  csvText: {
    fontSize: 10,
    fontFamily: 'monospace',
  },
  saveBtn: {
    marginTop: 14,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  reminderOptionsCol: {
    gap: 8,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  reminderCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  reminderIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reminderCardTitle: {
    fontSize: 13,
  },
  recBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  recBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  reminderCardSub: {
    fontSize: 10,
    marginTop: 2,
    lineHeight: 14,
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
  testReminderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
  },
  testReminderBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  upiCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  upiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  upiLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  upiTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  upiSub: {
    fontSize: 11,
    marginTop: 2,
  },
  upiBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  upiBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
