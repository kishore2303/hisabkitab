import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { QuickChip, UserSettings } from '../types/expense';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface QuickAdjustModalProps {
  visible: boolean;
  onClose: () => void;
  chip: QuickChip | null;
  onConfirm: (amount: number, updateDefault: boolean) => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

export const QuickAdjustModal: React.FC<QuickAdjustModalProps> = ({
  visible,
  onClose,
  chip,
  onConfirm,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  const [amountStr, setAmountStr] = useState<string>('');
  const [hasUserEdited, setHasUserEdited] = useState<boolean>(false);
  const [updateDefault, setUpdateDefault] = useState<boolean>(false);

  useEffect(() => {
    if (chip && visible) {
      setAmountStr(chip.amount.toString());
      setHasUserEdited(false);
      setUpdateDefault(false);
    }
  }, [chip, visible]);

  if (!chip) return null;

  const category = CATEGORIES[chip.categoryId] || CATEGORIES.other;
  const baseAmount = chip.amount;
  const currentAmount = parseFloat(amountStr) || 0;
  const isAmountChanged = currentAmount > 0 && currentAmount !== baseAmount;

  const triggerHaptic = (style = Haptics.ImpactFeedbackStyle.Light) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(style);
      } catch {}
    }
  };

  const handleDigit = (digit: string) => {
    triggerHaptic();
    if (!hasUserEdited) {
      // First keypress replaces initial default
      setHasUserEdited(true);
      if (digit === '00' || digit === '0') return;
      setAmountStr(digit);
    } else {
      if (amountStr.length >= 6) return;
      if (digit === '.' && amountStr.includes('.')) return;
      setAmountStr((prev) => prev + digit);
    }
  };

  const handleBackspace = () => {
    triggerHaptic();
    setHasUserEdited(true);
    setAmountStr((prev) => (prev.length <= 1 ? '' : prev.slice(0, -1)));
  };

  const handleClear = () => {
    triggerHaptic();
    setHasUserEdited(true);
    setAmountStr('');
  };

  const handleSetExactAmount = (amount: number) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setHasUserEdited(true);
    setAmountStr(amount.toString());
  };

  const handleAddDelta = (delta: number) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setHasUserEdited(true);
    const updated = Math.max(1, (parseFloat(amountStr) || 0) + delta);
    setAmountStr(updated.toString());
  };

  const handleConfirm = () => {
    if (currentAmount <= 0) return;
    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
    onConfirm(currentAmount, updateDefault);
    onClose();
  };

  // Generate contextual quick price buttons based on item cost profile
  const renderQuickPills = () => {
    if (baseAmount <= 40) {
      // Micro items (e.g. Coffee/Tea ₹15, Coconut ₹35-50, Milk ₹35)
      const pills = [10, 15, 20, 25, 30, 40];
      return (
        <View style={styles.pillsSection}>
          <Text style={[styles.pillsSectionLabel, { color: colors.textMuted }]}>
            Quick Prices:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
            {pills.map((val) => {
              const isSelected = currentAmount === val;
              return (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: isSelected ? colors.accent : colors.surfaceElevated,
                      borderColor: isSelected ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => handleSetExactAmount(val)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.pillBtnText,
                      {
                        color: isSelected ? '#FFFFFF' : colors.textPrimary,
                        fontWeight: isSelected ? '800' : '600',
                      },
                    ]}
                  >
                    {formatCurrency(val, settings.currencySymbol)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Multipliers row (1x, 2x, 3x) for cups/items */}
          <View style={styles.multipliersRow}>
            <Text style={[styles.pillsSectionLabel, { color: colors.textMuted }]}>
              Quantity:
            </Text>
            {[1, 2, 3, 4].map((qty) => {
              const val = baseAmount * qty;
              const isSelected = currentAmount === val;
              return (
                <TouchableOpacity
                  key={qty}
                  style={[
                    styles.multiplierBtn,
                    {
                      backgroundColor: isSelected ? colors.accentLight : colors.surfaceElevated,
                      borderColor: isSelected ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => handleSetExactAmount(val)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.multiplierText,
                      { color: isSelected ? colors.accent : colors.textSecondary },
                      isSelected && { fontWeight: '800' },
                    ]}
                  >
                    {qty}x ({formatCurrency(val, settings.currencySymbol)})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      );
    } else if (baseAmount <= 150) {
      // Commute / Meals / Groceries (₹50–₹150)
      const pills = [40, 50, 70, 100, 120, 150];
      return (
        <View style={styles.pillsSection}>
          <Text style={[styles.pillsSectionLabel, { color: colors.textMuted }]}>
            Quick Amounts:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
            {pills.map((val) => {
              const isSelected = currentAmount === val;
              return (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: isSelected ? colors.accent : colors.surfaceElevated,
                      borderColor: isSelected ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => handleSetExactAmount(val)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.pillBtnText,
                      {
                        color: isSelected ? '#FFFFFF' : colors.textPrimary,
                        fontWeight: isSelected ? '800' : '600',
                      },
                    ]}
                  >
                    {formatCurrency(val, settings.currencySymbol)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      );
    } else {
      // Larger items like Weekly Veggies (₹250+), Shopping
      return (
        <View style={styles.pillsSection}>
          <Text style={[styles.pillsSectionLabel, { color: colors.textMuted }]}>
            Quick Steps:
          </Text>
          <View style={styles.stepsRow}>
            <TouchableOpacity
              style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleAddDelta(-50)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>-₹50</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleAddDelta(-20)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>-₹20</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stepBtn, { backgroundColor: colors.accentLight, borderColor: colors.accent }]}
              onPress={() => handleSetExactAmount(baseAmount)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.accent, fontWeight: '700' }]}>
                Reset ({formatCurrency(baseAmount, settings.currencySymbol)})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleAddDelta(20)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>+₹20</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleAddDelta(50)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>+₹50</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
  };

  const numpadKeys = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['C', '0', '⌫'],
  ];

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
            {/* Header: Chip Icon + Title + Close Button */}
            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: category.color + '22' },
                  ]}
                >
                  <Ionicons
                    name={chip.icon as any || category.icon as any}
                    size={20}
                    color={category.color}
                  />
                </View>
                <View>
                  <Text style={[styles.chipTitle, { color: colors.textPrimary }]}>
                    {chip.label}
                  </Text>
                  <Text style={[styles.categorySubtitle, { color: colors.textMuted }]}>
                    {category.name} • Default: {formatCurrency(baseAmount, settings.currencySymbol)}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Amount Big Readout Display */}
            <View
              style={[
                styles.amountDisplayCard,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.currencySymbol, { color: colors.accent }]}>
                {settings.currencySymbol}
              </Text>
              <Text
                style={[
                  styles.amountNumber,
                  { color: colors.textPrimary },
                  amountStr === '' && { color: colors.textMuted },
                ]}
              >
                {amountStr || '0'}
              </Text>

              {amountStr.length > 0 && (
                <TouchableOpacity onPress={handleClear} style={styles.clearMiniBtn}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Contextual Quick Price Pills / Multipliers */}
            {renderQuickPills()}

            {/* Numpad */}
            <View style={styles.numpadContainer}>
              {numpadKeys.map((row, rIdx) => (
                <View key={rIdx} style={styles.numpadRow}>
                  {row.map((key) => {
                    const isAction = key === 'C' || key === '⌫';
                    return (
                      <TouchableOpacity
                        key={key}
                        style={[
                          styles.numpadKey,
                          {
                            backgroundColor: isAction
                              ? colors.surfaceElevated
                              : colors.numpadBg,
                          },
                        ]}
                        onPress={() => {
                          if (key === 'C') handleClear();
                          else if (key === '⌫') handleBackspace();
                          else handleDigit(key);
                        }}
                        activeOpacity={0.6}
                      >
                        {key === '⌫' ? (
                          <Ionicons
                            name="backspace-outline"
                            size={20}
                            color={colors.textPrimary}
                          />
                        ) : (
                          <Text
                            style={[
                              styles.numpadKeyText,
                              {
                                color: isAction
                                  ? colors.textSecondary
                                  : colors.numpadText,
                              },
                            ]}
                          >
                            {key}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Smart "Remember as new default" Toggle (visible if amount modified) */}
            {isAmountChanged && (
              <TouchableOpacity
                style={[
                  styles.updateDefaultRow,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
                onPress={() => {
                  triggerHaptic();
                  setUpdateDefault(!updateDefault);
                }}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: updateDefault ? colors.accent : colors.border,
                      backgroundColor: updateDefault ? colors.accent : 'transparent',
                    },
                  ]}
                >
                  {updateDefault && (
                    <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.updateDefaultText, { color: colors.textPrimary }]}>
                    Save {formatCurrency(currentAmount, settings.currencySymbol)} as new default for {chip.label}
                  </Text>
                  <Text style={[styles.updateDefaultSub, { color: colors.textMuted }]}>
                    Future 1-taps will use this new price
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Confirm / Log Button */}
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                {
                  backgroundColor: currentAmount > 0 ? colors.accent : colors.surfaceElevated,
                },
              ]}
              onPress={handleConfirm}
              disabled={currentAmount <= 0}
              activeOpacity={0.85}
            >
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={currentAmount > 0 ? '#FFFFFF' : colors.textMuted}
              />
              <Text
                style={[
                  styles.confirmBtnText,
                  { color: currentAmount > 0 ? '#FFFFFF' : colors.textMuted },
                ]}
              >
                Log {formatCurrency(currentAmount, settings.currencySymbol)} {chip.label}
              </Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    justifyContent: 'flex-end',
  },
  content: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  categorySubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountDisplayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 64,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    marginBottom: 12,
    position: 'relative',
  },
  currencySymbol: {
    fontSize: 26,
    fontWeight: '900',
    marginRight: 6,
  },
  amountNumber: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  clearMiniBtn: {
    position: 'absolute',
    right: 14,
    padding: 4,
  },
  pillsSection: {
    marginBottom: 12,
  },
  pillsSectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  pillBtnText: {
    fontSize: 12,
  },
  multipliersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  multiplierBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  multiplierText: {
    fontSize: 11,
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  stepBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  stepBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  numpadContainer: {
    gap: 8,
    marginBottom: 12,
  },
  numpadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  numpadKey: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numpadKeyText: {
    fontSize: 20,
    fontWeight: '700',
  },
  updateDefaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateDefaultText: {
    fontSize: 12,
    fontWeight: '700',
  },
  updateDefaultSub: {
    fontSize: 10,
    marginTop: 1,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 16,
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
