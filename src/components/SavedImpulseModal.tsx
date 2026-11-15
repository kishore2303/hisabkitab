import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { SavedImpulse, UserSettings } from '../types/expense';
import { formatCurrency, formatDateTime } from '../utils/formatters';

interface SavedImpulseModalProps {
  visible: boolean;
  onClose: () => void;
  savedImpulses: SavedImpulse[];
  onAddImpulse: (title: string, amount: number) => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

const COMMON_IMPULSES = [
  { title: 'Skipped late-night Swiggy/Zomato', amount: 280, icon: 'fast-food' },
  { title: 'Took Metro instead of peak Cab', amount: 160, icon: 'car-sport' },
  { title: 'Brewed coffee instead of cafe visit', amount: 120, icon: 'cafe' },
  { title: 'Avoided impulse online shopping purchase', amount: 450, icon: 'cart' },
  { title: 'Brought water bottle instead of buying', amount: 20, icon: 'water' },
];

export const SavedImpulseModal: React.FC<SavedImpulseModalProps> = ({
  visible,
  onClose,
  savedImpulses,
  onAddImpulse,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [customTitle, setCustomTitle] = useState('');
  const [customAmount, setCustomAmount] = useState('');

  const totalSaved = savedImpulses.reduce((sum, item) => sum + item.amount, 0);
  const chaiEquiv = Math.round(totalSaved / 15);

  const handleQuickAdd = (item: typeof COMMON_IMPULSES[0]) => {
    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
    onAddImpulse(item.title, item.amount);
  };

  const handleCustomAdd = () => {
    const parsed = parseFloat(customAmount);
    if (!customTitle.trim() || !parsed || parsed <= 0) {
      Alert.alert('Notice', 'Please enter a description and amount saved.');
      return;
    }
    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
    onAddImpulse(customTitle.trim(), parsed);
    setCustomTitle('');
    setCustomAmount('');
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
                <View style={[styles.trophyIconWrap, { backgroundColor: colors.accentLight }]}>
                  <Ionicons name="trophy" size={20} color={colors.accent} />
                </View>
                <View>
                  <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                    Impulse Savings Vault
                  </Text>
                  <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                    Turn resisted purchases into real financial power!
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Highlight Hero Card */}
              <View
                style={[
                  styles.heroCard,
                  { backgroundColor: colors.accentLight, borderColor: colors.accent },
                ]}
              >
                <Text style={[styles.heroLabel, { color: colors.accent }]}>
                  TOTAL IMPULSE MONEY SAVED
                </Text>
                <Text style={[styles.heroAmount, { color: colors.textPrimary }]}>
                  +{formatCurrency(totalSaved, settings.currencySymbol)}
                </Text>

                <View style={styles.heroFooter}>
                  <Ionicons name="sparkles" size={14} color={colors.accent} />
                  <Text style={[styles.heroSubText, { color: colors.accent }]}>
                    You avoided {savedImpulses.length} impulse traps! That's equivalent to{' '}
                    <Text style={{ fontWeight: '800' }}>{chaiEquiv} cups of chai</Text> saved!
                  </Text>
                </View>
              </View>

              {/* 1-Tap Resisted Presets */}
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                DID YOU RESIST ONE OF THESE TODAY?
              </Text>

              <View style={styles.presetList}>
                {COMMON_IMPULSES.map((imp, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.presetItem,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => handleQuickAdd(imp)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.presetLeft}>
                      <View style={[styles.presetIconBox, { backgroundColor: colors.surface }]}>
                        <Ionicons name={imp.icon as any} size={16} color={colors.accent} />
                      </View>
                      <Text style={[styles.presetTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                        {imp.title}
                      </Text>
                    </View>

                    <View style={[styles.presetBadge, { backgroundColor: colors.accentLight }]}>
                      <Text style={[styles.presetAmount, { color: colors.accent }]}>
                        + {settings.currencySymbol}{imp.amount}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Custom Resisted Expense Form */}
              <View
                style={[
                  styles.formCard,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.formTitle, { color: colors.textPrimary }]}>
                  + Log Another Avoided Expense
                </Text>

                <View style={styles.formRow}>
                  <TextInput
                    style={[
                      styles.formTitleInput,
                      { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface },
                    ]}
                    placeholder="e.g. Skipped movie popcorn"
                    placeholderTextColor={colors.textMuted}
                    value={customTitle}
                    onChangeText={setCustomTitle}
                  />
                  <TextInput
                    style={[
                      styles.formAmountInput,
                      { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface },
                    ]}
                    placeholder="₹ 250"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={customAmount}
                    onChangeText={setCustomAmount}
                  />
                  <TouchableOpacity
                    style={[styles.formAddBtn, { backgroundColor: colors.accent }]}
                    onPress={handleCustomAdd}
                  >
                    <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Recent Saved History */}
              <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginTop: 14 }]}>
                RECENT VICTORIES ({savedImpulses.length})
              </Text>

              <View style={styles.historyList}>
                {savedImpulses.map((s) => (
                  <View
                    key={s.id}
                    style={[
                      styles.historyRow,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.borderLight },
                    ]}
                  >
                    <View style={styles.historyLeft}>
                      <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
                      <View>
                        <Text style={[styles.historyTitle, { color: colors.textPrimary }]}>
                          {s.title}
                        </Text>
                        <Text style={[styles.historyDate, { color: colors.textMuted }]}>
                          {formatDateTime(s.timestamp)}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.historyAmount, { color: colors.accent }]}>
                      +{formatCurrency(s.amount, settings.currencySymbol)}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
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
    maxHeight: '92%',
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
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  trophyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 16,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
    marginTop: 4,
    marginBottom: 6,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroSubText: {
    fontSize: 12,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  presetList: {
    gap: 8,
    marginBottom: 14,
  },
  presetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  presetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 10,
  },
  presetIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetTitle: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  presetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  presetAmount: {
    fontSize: 12,
    fontWeight: '800',
  },
  formCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  formTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  formRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formTitleInput: {
    flex: 2,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
  },
  formAmountInput: {
    width: 70,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '700',
  },
  formAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyList: {
    gap: 8,
    marginBottom: 20,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  historyTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  historyDate: {
    fontSize: 10,
    marginTop: 2,
  },
  historyAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
});
