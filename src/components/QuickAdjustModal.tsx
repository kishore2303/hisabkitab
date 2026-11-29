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
import { Category, QuickChip, UserSettings } from '../types/expense';
import { getCategoryInfo } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface QuickAdjustModalProps {
  visible: boolean;
  onClose: () => void;
  chip: QuickChip | null;
  onConfirm: (
    totalAmount: number,
    updateDefault: boolean,
    newDefaultUnitPrice?: number
  ) => void;
  onOpenMarketRun?: () => void;
  settings: UserSettings;
  customCategories?: Category[];
  theme?: 'dark' | 'light';
}

export const QuickAdjustModal: React.FC<QuickAdjustModalProps> = ({
  visible,
  onClose,
  chip,
  onConfirm,
  onOpenMarketRun,
  settings,
  customCategories = [],
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  // Active unit price (e.g. ₹15 or ₹20 per cup)
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [unitPriceStr, setUnitPriceStr] = useState<string>('');
  // Active quantity multiplier (1x, 2x, 3x, etc.)
  const [quantity, setQuantity] = useState<number>(1);
  const [hasUserEdited, setHasUserEdited] = useState<boolean>(false);
  const [updateDefault, setUpdateDefault] = useState<boolean>(false);

  useEffect(() => {
    if (chip && visible) {
      setUnitPrice(chip.amount);
      setUnitPriceStr(chip.amount.toString());
      setQuantity(1);
      setHasUserEdited(false);
      setUpdateDefault(false);
    }
  }, [chip, visible]);

  if (!chip) return null;

  const category = getCategoryInfo(chip.categoryId, customCategories);
  const originalChipAmount = chip.amount;
  const currentTotal = Math.round(unitPrice * quantity);
  const isUnitPriceChanged = unitPrice > 0 && unitPrice !== originalChipAmount;

  const triggerHaptic = (style = Haptics.ImpactFeedbackStyle.Light) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(style);
      } catch {}
    }
  };

  // Numpad keypress: edits the unit price
  const handleDigit = (digit: string) => {
    triggerHaptic();
    let newStr = '';
    if (!hasUserEdited) {
      // First keypress replaces initial unit price
      setHasUserEdited(true);
      if (digit === '00' || digit === '0') return;
      newStr = digit;
    } else {
      if (unitPriceStr.length >= 6) return;
      if (digit === '.' && unitPriceStr.includes('.')) return;
      newStr = unitPriceStr + digit;
    }

    setUnitPriceStr(newStr);
    const parsed = parseFloat(newStr) || 0;
    setUnitPrice(parsed);
  };

  const handleBackspace = () => {
    triggerHaptic();
    setHasUserEdited(true);
    const newStr = unitPriceStr.length <= 1 ? '' : unitPriceStr.slice(0, -1);
    setUnitPriceStr(newStr);
    setUnitPrice(parseFloat(newStr) || 0);
  };

  const handleClear = () => {
    triggerHaptic();
    setHasUserEdited(true);
    setUnitPriceStr('');
    setUnitPrice(0);
    setQuantity(1);
  };

  // Set unit price via quick price pills (e.g. ₹10, ₹15, ₹20, ₹30)
  const handleSelectUnitPrice = (price: number) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setHasUserEdited(true);
    setUnitPrice(price);
    setUnitPriceStr(price.toString());
  };

  // Set quantity multiplier (1x, 2x, 3x)
  const handleSelectQuantity = (qty: number) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setQuantity(qty);
  };

  // Delta adjuster for larger items (e.g. Veggies -₹50, +₹50)
  const handleAddDelta = (delta: number) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setHasUserEdited(true);
    const updated = Math.max(1, (unitPrice || 0) + delta);
    setUnitPrice(updated);
    setUnitPriceStr(updated.toString());
  };

  const handleConfirm = () => {
    if (currentTotal <= 0) return;
    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
    onConfirm(
      currentTotal,
      updateDefault && isUnitPriceChanged,
      isUnitPriceChanged ? unitPrice : undefined
    );
    onClose();
  };

  // Generate contextual quick price buttons based on item cost profile
  const renderQuickPills = () => {
    if (originalChipAmount <= 50) {
      // Micro items (e.g. Coffee/Tea ₹15/₹20, Coconut ₹35-50, Milk ₹35)
      const pills = [10, 15, 20, 25, 30, 40, 50];
      return (
        <View style={styles.pillsSection}>
          <Text style={[styles.pillsSectionLabel, { color: colors.textMuted }]}>
            Unit Price:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
          >
            {pills.map((val) => {
              const isSelected = unitPrice === val;
              return (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: isSelected
                        ? colors.accent
                        : colors.surfaceElevated,
                      borderColor: isSelected ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => handleSelectUnitPrice(val)}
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

          {/* DYNAMIC MULTIPLIERS ROW: Updates in real-time based on current unitPrice! */}
          <View style={styles.multipliersSection}>
            <Text style={[styles.pillsSectionLabel, { color: colors.textMuted }]}>
              Quantity (x {formatCurrency(unitPrice || 0, settings.currencySymbol)}):
            </Text>
            <View style={styles.multipliersRow}>
              {[1, 2, 3, 4].map((qty) => {
                const totalForQty = Math.round((unitPrice || 0) * qty);
                const isSelected = quantity === qty;
                return (
                  <TouchableOpacity
                    key={qty}
                    style={[
                      styles.multiplierBtn,
                      {
                        backgroundColor: isSelected
                          ? colors.accentLight
                          : colors.surfaceElevated,
                        borderColor: isSelected ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => handleSelectQuantity(qty)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.multiplierText,
                        { color: isSelected ? colors.accent : colors.textSecondary },
                        isSelected && { fontWeight: '800' },
                      ]}
                    >
                      {qty}x ({formatCurrency(totalForQty, settings.currencySymbol)})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      );
    } else if (originalChipAmount <= 150) {
      // Commute / Meals / Groceries (₹50–₹150)
      const pills = [35, 40, 50, 70, 100, 120, 150];
      return (
        <View style={styles.pillsSection}>
          <Text style={[styles.pillsSectionLabel, { color: colors.textMuted }]}>
            Quick Amounts:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
          >
            {pills.map((val) => {
              const isSelected = unitPrice === val && quantity === 1;
              return (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: isSelected
                        ? colors.accent
                        : colors.surfaceElevated,
                      borderColor: isSelected ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => {
                    handleSelectUnitPrice(val);
                    setQuantity(1);
                  }}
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

          {/* Quick 2x / 3x multiplier */}
          <View style={styles.multipliersSection}>
            <View style={styles.multipliersRow}>
              {[1, 2, 3].map((qty) => {
                const totalForQty = Math.round((unitPrice || 0) * qty);
                const isSelected = quantity === qty;
                return (
                  <TouchableOpacity
                    key={qty}
                    style={[
                      styles.multiplierBtn,
                      {
                        backgroundColor: isSelected
                          ? colors.accentLight
                          : colors.surfaceElevated,
                        borderColor: isSelected ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => handleSelectQuantity(qty)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.multiplierText,
                        { color: isSelected ? colors.accent : colors.textSecondary },
                        isSelected && { fontWeight: '800' },
                      ]}
                    >
                      {qty}x ({formatCurrency(totalForQty, settings.currencySymbol)})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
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
              style={[
                styles.stepBtn,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
              onPress={() => handleAddDelta(-50)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>
                -₹50
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.stepBtn,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
              onPress={() => handleAddDelta(-20)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>
                -₹20
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.stepBtn,
                { backgroundColor: colors.accentLight, borderColor: colors.accent },
              ]}
              onPress={() => {
                handleSelectUnitPrice(originalChipAmount);
                setQuantity(1);
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.stepBtnText,
                  { color: colors.accent, fontWeight: '700' },
                ]}
              >
                Reset ({formatCurrency(originalChipAmount, settings.currencySymbol)})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.stepBtn,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
              onPress={() => handleAddDelta(20)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>
                +₹20
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.stepBtn,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
              onPress={() => handleAddDelta(50)}
              activeOpacity={0.7}
            >
              <Text style={[styles.stepBtnText, { color: colors.textSecondary }]}>
                +₹50
              </Text>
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
                    {category.name} • Default:{' '}
                    {formatCurrency(originalChipAmount, settings.currencySymbol)}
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
                  currentTotal === 0 && { color: colors.textMuted },
                ]}
              >
                {currentTotal || '0'}
              </Text>

              {quantity > 1 && (
                <View style={[styles.qtyBadge, { backgroundColor: colors.accentLight }]}>
                  <Text style={[styles.qtyBadgeText, { color: colors.accent }]}>
                    {quantity}x ({formatCurrency(unitPrice, settings.currencySymbol)} each)
                  </Text>
                </View>
              )}

              {unitPriceStr.length > 0 && (
                <TouchableOpacity onPress={handleClear} style={styles.clearMiniBtn}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Contextual Quick Price Pills / Multipliers */}
            {renderQuickPills()}

            {/* Sunday Market Run Shortcut for Veggies & Groceries */}
            {onOpenMarketRun &&
              (chip.categoryId === 'groceries' ||
                chip.label.toLowerCase().includes('veggie')) && (
                <TouchableOpacity
                  style={[
                    styles.marketRunShortcut,
                    {
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      borderColor: colors.safe,
                    },
                  ]}
                  onPress={() => {
                    onClose();
                    onOpenMarketRun();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.marketRunShortcutLeft}>
                    <Ionicons name="cart" size={15} color={colors.safe} />
                    <Text
                      style={[
                        styles.marketRunShortcutText,
                        { color: colors.safe },
                      ]}
                    >
                      Multiple Stalls? Open Sunday Market Run Mode
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward" size={14} color={colors.safe} />
                </TouchableOpacity>
              )}

            {/* Numpad for entering unit price */}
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

            {/* Smart "Remember as new default" Toggle (updates the unit price default) */}
            {isUnitPriceChanged && (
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
                    Save {formatCurrency(unitPrice, settings.currencySymbol)} as new default for {chip.label}
                  </Text>
                  <Text style={[styles.updateDefaultSub, { color: colors.textMuted }]}>
                    Future 1-taps will use {formatCurrency(unitPrice, settings.currencySymbol)} as unit price
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Confirm / Log Button */}
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                {
                  backgroundColor: currentTotal > 0 ? colors.accent : colors.surfaceElevated,
                },
              ]}
              onPress={handleConfirm}
              disabled={currentTotal <= 0}
              activeOpacity={0.85}
            >
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={currentTotal > 0 ? '#FFFFFF' : colors.textMuted}
              />
              <Text
                style={[
                  styles.confirmBtnText,
                  { color: currentTotal > 0 ? '#FFFFFF' : colors.textMuted },
                ]}
              >
                Log {formatCurrency(currentTotal, settings.currencySymbol)} {chip.label}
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
  qtyBadge: {
    position: 'absolute',
    left: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  qtyBadgeText: {
    fontSize: 10,
    fontWeight: '700',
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
  multipliersSection: {
    marginTop: 8,
  },
  multipliersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  multiplierBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  marketRunShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  marketRunShortcutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  marketRunShortcutText: {
    fontSize: 11,
    fontWeight: '700',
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
