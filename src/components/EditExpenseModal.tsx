import React, { useState, useEffect, useMemo } from 'react';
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
import { THEME } from '../constants/theme';
import { Category, CategoryId, Expense, TransactionType, UserSettings } from '../types/expense';
import { getAllCategoriesMap } from '../constants/categories';
import { formatDateTime } from '../utils/formatters';
import { findSimilarExpenses } from '../utils/merchantMatcher';

interface EditExpenseModalProps {
  expense: Expense | null;
  allExpenses?: Expense[];
  visible: boolean;
  onClose: () => void;
  onUpdate: (updatedExpense: Expense, applyToSimilar?: boolean) => void;
  onDelete: (id: string) => void;
  settings: UserSettings;
  customCategories?: Category[];
  onOpenAddCategory?: () => void;
  theme?: 'dark' | 'light';
}

export const EditExpenseModal: React.FC<EditExpenseModalProps> = ({
  expense,
  allExpenses = [],
  visible,
  onClose,
  onUpdate,
  onDelete,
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
  const [merchant, setMerchant] = useState('');
  const [applyToSimilar, setApplyToSimilar] = useState(true);

  const similarMatches = useMemo(() => {
    if (!expense || allExpenses.length === 0) return [];
    return findSimilarExpenses(expense, allExpenses);
  }, [expense, allExpenses]);

  useEffect(() => {
    if (expense) {
      setTxnType(expense.type || 'expense');
      setAmountStr(expense.amount.toString());
      setSelectedCategory(expense.categoryId);
      setNote(expense.note || '');
      setMerchant(expense.merchant || '');
      setApplyToSimilar(true);
    }
  }, [expense]);

  if (!expense) return null;

  const handleSave = () => {
    const parsedAmount = parseFloat(amountStr);
    if (!parsedAmount || parsedAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount.');
      return;
    }

    onUpdate(
      {
        ...expense,
        type: txnType,
        amount: parsedAmount,
        categoryId: selectedCategory,
        note: note.trim(),
        merchant: merchant.trim() || undefined,
        isMicroUpi: txnType === 'expense' && parsedAmount <= 100,
      },
      similarMatches.length > 0 && applyToSimilar
    );
    onClose();
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Entry',
      'Are you sure you want to remove this record?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDelete(expense.id);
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
              <View>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                  Edit Transaction
                </Text>
                <Text style={[styles.headerSub, { color: colors.textMuted }]}>
                  {formatDateTime(expense.timestamp)}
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
              {/* Type Switcher */}
              <View style={[styles.typeToggleContainer, { backgroundColor: colors.surfaceElevated }]}>
                <TouchableOpacity
                  style={[
                    styles.typeToggleBtn,
                    txnType === 'expense' && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
                  ]}
                  onPress={() => setTxnType('expense')}
                >
                  <Text
                    style={[
                      styles.typeToggleText,
                      { color: txnType === 'expense' ? colors.textPrimary : colors.textMuted },
                      txnType === 'expense' && { fontWeight: '700' },
                    ]}
                  >
                    ↑ Spent (Expense)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeToggleBtn,
                    txnType === 'income' && { backgroundColor: colors.safe },
                  ]}
                  onPress={() => {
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

              {/* Amount Input */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  AMOUNT ({settings.currencySymbol})
                </Text>
                <TextInput
                  style={[
                    styles.textInputLarge,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      color: txnType === 'income' ? colors.accent : colors.textPrimary,
                    },
                  ]}
                  keyboardType="numeric"
                  value={amountStr}
                  onChangeText={setAmountStr}
                />
              </View>

              {/* Category Picker */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  CATEGORY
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
                        onPress={() => setSelectedCategory(cat.id)}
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
                      onPress={onOpenAddCategory}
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

              {/* Merchant & Note */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  {txnType === 'income' ? 'SENDER / SOURCE' : 'MERCHANT OR VPA'}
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
                  value={merchant}
                  onChangeText={setMerchant}
                  placeholder={txnType === 'income' ? 'e.g. Rahul Sharma, Salary' : 'e.g. Ramesh Tea Stall'}
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  NOTE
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
                  value={note}
                  onChangeText={setNote}
                  placeholder="Optional details..."
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              {/* Similar Transactions Sync Toggle */}
              {similarMatches.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.similarBanner,
                    {
                      backgroundColor: applyToSimilar
                        ? colors.accentLight
                        : colors.surfaceElevated,
                      borderColor: applyToSimilar ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => setApplyToSimilar((prev) => !prev)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={applyToSimilar ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={applyToSimilar ? colors.accent : colors.textMuted}
                  />
                  <View style={styles.similarTextWrap}>
                    <Text style={[styles.similarTitle, { color: colors.textPrimary }]}>
                      Apply label & category to {similarMatches.length} similar{' '}
                      {similarMatches.length === 1 ? 'transaction' : 'transactions'}
                    </Text>
                    <Text style={[styles.similarSub, { color: colors.textSecondary }]}>
                      Also remembers this vendor for future imports
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              {/* Action Buttons */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[
                    styles.deleteBtn,
                    {
                      backgroundColor: colors.dangerLight,
                      borderColor: colors.danger,
                    },
                  ]}
                  onPress={handleDelete}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                  <Text style={[styles.deleteBtnText, { color: colors.danger }]}>
                    Delete
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.saveBtn, { backgroundColor: colors.accent }]}
                  onPress={handleSave}
                >
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                </TouchableOpacity>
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
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeToggleContainer: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 4,
    marginBottom: 14,
  },
  typeToggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  typeToggleText: {
    fontSize: 12,
  },
  section: {
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  textInputLarge: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 22,
    fontWeight: '800',
  },
  textInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  categoryScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
    marginBottom: 16,
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 2,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  similarBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  similarTextWrap: {
    flex: 1,
  },
  similarTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  similarSub: {
    fontSize: 11,
    marginTop: 2,
  },
});
