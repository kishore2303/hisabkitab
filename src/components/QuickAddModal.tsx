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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { Category, CategoryId, TransactionType, UserSettings } from '../types/expense';
import { getAllCategoriesMap } from '../constants/categories';

interface QuickAddModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (amount: number, categoryId: CategoryId, note: string, type: TransactionType) => void;
  settings: UserSettings;
  customCategories?: Category[];
  onOpenAddCategory?: () => void;
  theme?: 'dark' | 'light';
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  visible,
  onClose,
  onSave,
  settings,
  customCategories = [],
  onOpenAddCategory,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [txnType, setTxnType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('food');
  const [note, setNote] = useState('');

  const triggerHaptic = () => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
  };

  const handleDigit = (digit: string) => {
    triggerHaptic();
    if (amountStr.length >= 7) return;
    if (digit === '.' && amountStr.includes('.')) return;
    if (amountStr === '' && (digit === '0' || digit === '00')) return;
    setAmountStr((prev) => prev + digit);
  };

  const handleBackspace = () => {
    triggerHaptic();
    setAmountStr((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    triggerHaptic();
    setAmountStr('');
  };

  const handleSave = () => {
    const parsed = parseFloat(amountStr);
    if (!parsed || parsed <= 0) return;

    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }

    onSave(parsed, selectedCategory, note.trim(), txnType);
    setAmountStr('');
    setNote('');
    onClose();
  };

  const numpadKeys = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['00', '0', '⌫'],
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
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {/* Header with Type Switcher */}
            <View style={styles.header}>
              <View style={[styles.typeToggleContainer, { backgroundColor: colors.surfaceElevated }]}>
                <TouchableOpacity
                  style={[
                    styles.typeToggleBtn,
                    txnType === 'expense' && { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                  ]}
                  onPress={() => {
                    triggerHaptic();
                    setTxnType('expense');
                    if (selectedCategory === 'income') setSelectedCategory('food');
                  }}
                >
                  <Text
                    style={[
                      styles.typeToggleText,
                      { color: txnType === 'expense' ? colors.textPrimary : colors.textMuted },
                      txnType === 'expense' && { fontWeight: '700' },
                    ]}
                  >
                    ↑ Spent
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeToggleBtn,
                    txnType === 'income' && { backgroundColor: colors.safe },
                  ]}
                  onPress={() => {
                    triggerHaptic();
                    setTxnType('income');
                    setSelectedCategory('income');
                  }}
                >
                  <Text
                    style={[
                      styles.typeToggleText,
                      { color: txnType === 'income' ? '#FFFFFF' : colors.textMuted },
                      txnType === 'income' && { fontWeight: '700' },
                    ]}
                  >
                    ↓ Refund / Inflow
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Display Amount */}
            <View style={styles.amountDisplayContainer}>
              <Text
                style={[
                  styles.currencyPrefix,
                  { color: txnType === 'income' ? colors.accent : colors.warning },
                ]}
              >
                {txnType === 'income' ? '+' : '-'} {settings.currencySymbol}
              </Text>
              <Text
                style={[
                  styles.amountNumber,
                  {
                    color: amountStr
                      ? txnType === 'income'
                        ? colors.accent
                        : colors.textPrimary
                      : colors.textMuted,
                  },
                ]}
              >
                {amountStr || '0'}
              </Text>
              {amountStr.length > 0 && (
                <TouchableOpacity onPress={handleClear} style={styles.clearBadge}>
                  <Text style={[styles.clearBadgeText, { color: colors.textMuted }]}>
                    Clear
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Category Pills */}
            <View style={styles.categorySection}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                Category
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryScroll}
              >
                {Object.values(getAllCategoriesMap(customCategories)).map((cat) => {
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.catPill,
                        {
                          backgroundColor: isSelected
                            ? cat.color
                            : colors.surfaceElevated,
                          borderColor: isSelected ? cat.color : colors.border,
                        },
                      ]}
                      onPress={() => {
                        triggerHaptic();
                        setSelectedCategory(cat.id);
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={cat.icon as any}
                        size={14}
                        color={isSelected ? '#FFFFFF' : cat.color}
                      />
                      <Text
                        style={[
                          styles.catPillText,
                          {
                            color: isSelected ? '#FFFFFF' : colors.textPrimary,
                            fontWeight: isSelected ? '700' : '500',
                          },
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {onOpenAddCategory && (
                  <TouchableOpacity
                    style={[
                      styles.catPill,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.accent,
                        borderStyle: 'dashed',
                      },
                    ]}
                    onPress={() => {
                      triggerHaptic();
                      onOpenAddCategory();
                    }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="add" size={15} color={colors.accent} />
                    <Text
                      style={[
                        styles.catPillText,
                        { color: colors.accent, fontWeight: '600' },
                      ]}
                    >
                      New
                    </Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
            </View>

            {/* Optional Note / Merchant */}
            <View style={styles.noteContainer}>
              <Ionicons
                name="pencil-outline"
                size={16}
                color={colors.textMuted}
                style={styles.noteIcon}
              />
              <TextInput
                style={[
                  styles.noteInput,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
                placeholder={
                  txnType === 'income'
                    ? 'Optional sender/source (e.g. Rahul split, Salary)'
                    : 'Optional note / merchant (e.g. Ramesh Chai)'
                }
                placeholderTextColor={colors.textMuted}
                value={note}
                onChangeText={setNote}
              />
            </View>

            {/* Numpad */}
            <View style={styles.numpadGrid}>
              {numpadKeys.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.numpadRow}>
                  {row.map((k) => (
                    <TouchableOpacity
                      key={k}
                      style={[
                        styles.numpadBtn,
                        {
                          backgroundColor:
                            k === '⌫'
                              ? colors.surfaceElevated
                              : colors.numpadBg,
                        },
                      ]}
                      onPress={() => {
                        if (k === '⌫') handleBackspace();
                        else handleDigit(k);
                      }}
                      activeOpacity={0.6}
                    >
                      {k === '⌫' ? (
                        <Ionicons
                          name="backspace-outline"
                          size={22}
                          color={colors.textPrimary}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.numpadKeyText,
                            { color: colors.numpadText },
                          ]}
                        >
                          {k}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>

            {/* Save Button */}
            <TouchableOpacity
              style={[
                styles.saveBtn,
                {
                  backgroundColor:
                    parseFloat(amountStr) > 0
                      ? txnType === 'income'
                        ? colors.accent
                        : colors.surfaceElevated
                      : colors.border,
                  borderColor: colors.border,
                  borderWidth: parseFloat(amountStr) > 0 && txnType === 'expense' ? 1 : 0,
                },
              ]}
              disabled={!parseFloat(amountStr)}
              onPress={handleSave}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.saveBtnText,
                  { color: parseFloat(amountStr) > 0 && txnType === 'expense' ? colors.textPrimary : '#FFFFFF' },
                ]}
              >
                {parseFloat(amountStr) > 0
                  ? txnType === 'income'
                    ? `Save Credit +${settings.currencySymbol}${amountStr}`
                    : `Save Spent -${settings.currencySymbol}${amountStr}`
                  : 'Enter an amount'}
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
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    flex: 1,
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  typeToggleContainer: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  typeToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  typeToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountDisplayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  currencyPrefix: {
    fontSize: 28,
    fontWeight: '800',
    marginRight: 6,
  },
  amountNumber: {
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1,
  },
  clearBadge: {
    position: 'absolute',
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  clearBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  categorySection: {
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  categoryScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 12,
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    position: 'relative',
  },
  noteIcon: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
  },
  noteInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingLeft: 36,
    paddingRight: 12,
    fontSize: 13,
  },
  numpadGrid: {
    gap: 8,
    marginBottom: 14,
  },
  numpadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  numpadBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numpadKeyText: {
    fontSize: 22,
    fontWeight: '700',
  },
  saveBtn: {
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
