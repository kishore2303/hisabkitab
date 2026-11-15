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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { CategoryId, UserSettings } from '../types/expense';
import { formatCurrency } from '../utils/formatters';

interface MarketStallItem {
  id: string;
  amount: number;
  label: string;
}

interface MarketRunModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmMarketRun: (
    total: number,
    items: MarketStallItem[],
    consolidate: boolean
  ) => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

const COMMON_MARKET_TAGS = [
  'Tomatoes & Onions',
  'Leafy Greens',
  'Vegetables',
  'Chillies & Ginger',
  'Fruits',
  'Tender Coconut',
  'Flowers',
];

export const MarketRunModal: React.FC<MarketRunModalProps> = ({
  visible,
  onClose,
  onConfirmMarketRun,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  const [stalls, setStalls] = useState<MarketStallItem[]>([]);
  const [currentAmountStr, setCurrentAmountStr] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string>('Vegetables');
  const [consolidate, setConsolidate] = useState<boolean>(true);

  const grandTotal = stalls.reduce((sum, s) => sum + s.amount, 0);

  const triggerHaptic = (style = Haptics.ImpactFeedbackStyle.Light) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(style);
      } catch {}
    }
  };

  const handleDigit = (digit: string) => {
    triggerHaptic();
    if (currentAmountStr.length >= 5) return;
    if (digit === '0' && currentAmountStr === '') return;
    setCurrentAmountStr((prev) => prev + digit);
  };

  const handleBackspace = () => {
    triggerHaptic();
    setCurrentAmountStr((prev) => (prev.length <= 1 ? '' : prev.slice(0, -1)));
  };

  const handleAddStall = (overrideAmount?: number) => {
    const amt = overrideAmount || parseFloat(currentAmountStr);
    if (!amt || amt <= 0) return;

    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);

    const newItem: MarketStallItem = {
      id: `stall-${Date.now()}-${Math.random().toString(36).substr(2, 3)}`,
      amount: amt,
      label: selectedTag || `Vendor ${stalls.length + 1}`,
    };

    setStalls((prev) => [...prev, newItem]);
    setCurrentAmountStr('');
  };

  const handleDeleteStall = (id: string) => {
    triggerHaptic();
    setStalls((prev) => prev.filter((s) => s.id !== id));
  };

  const handleClearAll = () => {
    triggerHaptic();
    setStalls([]);
    setCurrentAmountStr('');
  };

  const handleFinish = () => {
    // If there's an amount currently in the input, add it first
    let finalStalls = [...stalls];
    const pendingAmount = parseFloat(currentAmountStr);
    if (pendingAmount > 0) {
      finalStalls.push({
        id: `stall-${Date.now()}`,
        amount: pendingAmount,
        label: selectedTag || `Vendor ${stalls.length + 1}`,
      });
    }

    if (finalStalls.length === 0) return;

    const finalTotal = finalStalls.reduce((sum, s) => sum + s.amount, 0);

    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }

    onConfirmMarketRun(finalTotal, finalStalls, consolidate);
    setStalls([]);
    setCurrentAmountStr('');
    onClose();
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
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: 'rgba(16, 185, 129, 0.16)' },
                  ]}
                >
                  <Ionicons name="cart" size={20} color={colors.safe} />
                </View>
                <View>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>
                    Sunday Market Run
                  </Text>
                  <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                    Rapid multi-vendor veggie tally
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

            {/* Grand Total Hero Banner */}
            <View
              style={[
                styles.totalBanner,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <View>
                <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                  MARKET TOTAL ({stalls.length} {stalls.length === 1 ? 'stall' : 'stalls'})
                </Text>
                <Text style={[styles.totalAmount, { color: colors.safe }]}>
                  {formatCurrency(grandTotal, settings.currencySymbol)}
                </Text>
              </View>

              {stalls.length > 0 && (
                <TouchableOpacity onPress={handleClearAll} style={styles.resetBtn}>
                  <Text style={[styles.resetText, { color: colors.danger }]}>
                    Clear
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Added Stalls Tape (Horizontal or Vertical List) */}
            {stalls.length > 0 && (
              <View style={styles.tapeContainer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tapeScroll}
                >
                  {stalls.map((s, idx) => (
                    <View
                      key={s.id}
                      style={[
                        styles.stallChip,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View>
                        <Text style={[styles.stallAmount, { color: colors.textPrimary }]}>
                          {formatCurrency(s.amount, settings.currencySymbol)}
                        </Text>
                        <Text
                          style={[styles.stallLabel, { color: colors.textMuted }]}
                          numberOfLines={1}
                        >
                          #{idx + 1} {s.label}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleDeleteStall(s.id)}
                        style={styles.delStallBtn}
                      >
                        <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Current Amount Input & Tag Bar */}
            <View style={styles.inputSection}>
              {/* Common Market Tag Pills */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tagScroll}
              >
                {COMMON_MARKET_TAGS.map((t) => {
                  const isSel = selectedTag === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      style={[
                        styles.tagPill,
                        {
                          backgroundColor: isSel
                            ? colors.accentLight
                            : colors.surfaceElevated,
                          borderColor: isSel ? colors.accent : colors.border,
                        },
                      ]}
                      onPress={() => setSelectedTag(t)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.tagText,
                          {
                            color: isSel ? colors.accent : colors.textSecondary,
                            fontWeight: isSel ? '700' : '500',
                          },
                        ]}
                      >
                        {t}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Amount Display & Quick Add Button Row */}
              <View style={styles.amountInputRow}>
                <View
                  style={[
                    styles.amountBox,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: currentAmountStr ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.currencyPrefix, { color: colors.accent }]}>
                    {settings.currencySymbol}
                  </Text>
                  <Text
                    style={[
                      styles.amountNumber,
                      { color: colors.textPrimary },
                      !currentAmountStr && { color: colors.textMuted },
                    ]}
                  >
                    {currentAmountStr || '0'}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.addStallBtn,
                    {
                      backgroundColor: currentAmountStr
                        ? colors.accent
                        : colors.surfaceElevated,
                    },
                  ]}
                  onPress={() => handleAddStall()}
                  disabled={!currentAmountStr}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="add"
                    size={22}
                    color={currentAmountStr ? '#FFFFFF' : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.addStallBtnText,
                      { color: currentAmountStr ? '#FFFFFF' : colors.textMuted },
                    ]}
                  >
                    + Add Stall
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Common Stall Price Shortcuts (e.g. ₹20, ₹30, ₹40, ₹60, ₹80) */}
              <View style={styles.quickPricesRow}>
                {[20, 30, 40, 50, 60, 80, 100].map((pr) => (
                  <TouchableOpacity
                    key={pr}
                    style={[
                      styles.quickPricePill,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => handleAddStall(pr)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.quickPriceText, { color: colors.textPrimary }]}>
                      +{formatCurrency(pr, settings.currencySymbol)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Compact Numpad */}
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
                          if (key === 'C') setCurrentAmountStr('');
                          else if (key === '⌫') handleBackspace();
                          else handleDigit(key);
                        }}
                        activeOpacity={0.6}
                      >
                        {key === '⌫' ? (
                          <Ionicons
                            name="backspace-outline"
                            size={18}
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

            {/* Consolidate Checkbox */}
            <TouchableOpacity
              style={[
                styles.consolidateRow,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
              onPress={() => setConsolidate(!consolidate)}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: consolidate ? colors.accent : colors.border,
                    backgroundColor: consolidate ? colors.accent : 'transparent',
                  },
                ]}
              >
                {consolidate && (
                  <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.consolidateTitle, { color: colors.textPrimary }]}>
                  Log as single entry: "Sunday Veggie Market"
                </Text>
                <Text style={[styles.consolidateSub, { color: colors.textMuted }]}>
                  {consolidate
                    ? '1 clean record for the whole market trip'
                    : 'Log each stall as a separate transaction'}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Finish & Log Market Run Button */}
            <TouchableOpacity
              style={[
                styles.finishBtn,
                {
                  backgroundColor:
                    grandTotal > 0 || parseFloat(currentAmountStr) > 0
                      ? colors.safe
                      : colors.surfaceElevated,
                },
              ]}
              onPress={handleFinish}
              disabled={grandTotal <= 0 && !currentAmountStr}
              activeOpacity={0.85}
            >
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={
                  grandTotal > 0 || parseFloat(currentAmountStr) > 0
                    ? '#FFFFFF'
                    : colors.textMuted
                }
              />
              <Text
                style={[
                  styles.finishBtnText,
                  {
                    color:
                      grandTotal > 0 || parseFloat(currentAmountStr) > 0
                        ? '#FFFFFF'
                        : colors.textMuted,
                  },
                ]}
              >
                Log Market Run ({formatCurrency(
                  grandTotal + (parseFloat(currentAmountStr) || 0),
                  settings.currencySymbol
                )}) ✓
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
    padding: 18,
    paddingBottom: 22,
    maxHeight: '94%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  totalLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  resetText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tapeContainer: {
    marginBottom: 8,
  },
  tapeScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  stallChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  stallAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
  stallLabel: {
    fontSize: 10,
    maxWidth: 90,
  },
  delStallBtn: {
    padding: 2,
  },
  inputSection: {
    marginBottom: 8,
  },
  tagScroll: {
    gap: 6,
    marginBottom: 8,
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 11,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  amountBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
  },
  currencyPrefix: {
    fontSize: 20,
    fontWeight: '800',
    marginRight: 6,
  },
  amountNumber: {
    fontSize: 24,
    fontWeight: '800',
  },
  addStallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  addStallBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickPricesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickPricePill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  quickPriceText: {
    fontSize: 11,
    fontWeight: '600',
  },
  numpadContainer: {
    gap: 6,
    marginBottom: 10,
  },
  numpadRow: {
    flexDirection: 'row',
    gap: 6,
  },
  numpadKey: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numpadKeyText: {
    fontSize: 18,
    fontWeight: '700',
  },
  consolidateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consolidateTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  consolidateSub: {
    fontSize: 10,
    marginTop: 1,
  },
  finishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: 16,
  },
  finishBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
