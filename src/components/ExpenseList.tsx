import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { Category, CategoryId, Expense, UserSettings } from '../types/expense';
import { CATEGORIES, getCategoryInfo } from '../constants/categories';
import { formatCurrency, formatDateTime } from '../utils/formatters';

interface ExpenseListProps {
  expenses: Expense[];
  onDeleteExpense: (id: string) => void;
  onEditExpense: (expense: Expense) => void;
  onOpenQuickAdd: () => void;
  settings: UserSettings;
  customCategories?: Category[];
  theme?: 'dark' | 'light';
}

type TypeFilterTab = 'all' | 'expense' | 'micro' | 'income';

export const ExpenseList: React.FC<ExpenseListProps> = ({
  expenses,
  onDeleteExpense,
  onEditExpense,
  onOpenQuickAdd,
  settings,
  customCategories = [],
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [searchQuery, setSearchQuery] = useState('');
  const [typeTab, setTypeTab] = useState<TypeFilterTab>('all');

  const filtered = useMemo(() => {
    return expenses.filter((item) => {
      // Type filter
      if (typeTab === 'expense' && item.type === 'income') return false;
      if (typeTab === 'micro' && (item.type === 'income' || item.amount > 100)) return false;
      if (typeTab === 'income' && item.type !== 'income') return false;

      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      const matchMerchant = (item.merchant || '').toLowerCase().includes(q);
      const matchNote = (item.note || '').toLowerCase().includes(q);
      const matchCategory = getCategoryInfo(item.categoryId, customCategories)
        .name.toLowerCase()
        .includes(q);

      return matchMerchant || matchNote || matchCategory;
    });
  }, [expenses, searchQuery, typeTab, customCategories]);

  const expenseCount = useMemo(
    () => expenses.filter((e) => e.type !== 'income').length,
    [expenses]
  );
  const microCount = useMemo(
    () => expenses.filter((e) => e.type !== 'income' && e.amount <= 100).length,
    [expenses]
  );
  const incomeCount = useMemo(
    () => expenses.filter((e) => e.type === 'income').length,
    [expenses]
  );

  const confirmDelete = (id: string, label: string) => {
    Alert.alert(
      'Delete Entry',
      `Are you sure you want to delete "${label}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDeleteExpense(id),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header and Type Filter Strip */}
      <View style={styles.headerRow}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          ACTIVITY LOG ({filtered.length})
        </Text>

        {/* Spent vs Credit Filter Pills */}
        <View style={[styles.typeFilterRow, { backgroundColor: colors.surfaceElevated }]}>
          <TouchableOpacity
            style={[
              styles.typeFilterPill,
              typeTab === 'all' && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
            ]}
            onPress={() => setTypeTab('all')}
          >
            <Text
              style={[
                styles.typeFilterText,
                { color: typeTab === 'all' ? colors.textPrimary : colors.textMuted },
                typeTab === 'all' && { fontWeight: '700' },
              ]}
            >
              All ({expenses.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeFilterPill,
              typeTab === 'expense' && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
            ]}
            onPress={() => setTypeTab('expense')}
          >
            <Text
              style={[
                styles.typeFilterText,
                { color: typeTab === 'expense' ? colors.textPrimary : colors.textMuted },
                typeTab === 'expense' && { fontWeight: '700' },
              ]}
            >
              Spent ({expenseCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeFilterPill,
              typeTab === 'micro' && { backgroundColor: colors.warning },
            ]}
            onPress={() => setTypeTab('micro')}
          >
            <Text
              style={[
                styles.typeFilterText,
                { color: typeTab === 'micro' ? '#FFFFFF' : colors.warning },
                typeTab === 'micro' && { fontWeight: '700' },
              ]}
            >
              ≤₹100 ({microCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeFilterPill,
              typeTab === 'income' && { backgroundColor: colors.safe },
            ]}
            onPress={() => setTypeTab('income')}
          >
            <Text
              style={[
                styles.typeFilterText,
                { color: typeTab === 'income' ? '#FFFFFF' : colors.safe },
                typeTab === 'income' && { fontWeight: '700' },
              ]}
            >
              Refunds ({incomeCount})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Input Bar */}
      {expenses.length > 0 && (
        <View style={styles.searchContainer}>
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: colors.textPrimary }]}
              placeholder="Search by merchant, note, or category..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Empty State */}
      {filtered.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View
            style={[
              styles.emptyIconCircle,
              { backgroundColor: colors.surfaceElevated },
            ]}
          >
            <Ionicons
              name={typeTab === 'income' ? 'wallet-outline' : 'receipt-outline'}
              size={32}
              color={colors.textMuted}
            />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            {searchQuery
              ? 'No matching activity'
              : typeTab === 'income'
              ? 'No credit transactions yet'
              : 'No expenses recorded'}
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            {searchQuery
              ? 'Try searching with a different term'
              : typeTab === 'income'
              ? 'When someone sends you money via UPI or you receive refunds, they will appear here.'
              : 'Tap any speed-dial button above or log your first UPI payment.'}
          </Text>
          {!searchQuery && (
            <TouchableOpacity
              style={[styles.emptyAddBtn, { backgroundColor: colors.accent }]}
              onPress={onOpenQuickAdd}
            >
              <Text style={styles.emptyAddBtnText}>+ Add First Entry</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        /* List of Expenses */
        filtered.map((item) => {
          const isIncome = item.type === 'income';
          const cat = isIncome && item.categoryId === 'income'
            ? CATEGORIES.income
            : getCategoryInfo(item.categoryId, customCategories);
          const isMicro = !isIncome && item.amount <= 100;
          const displayName =
            item.merchant || item.note || (isIncome ? 'Credit / Income' : cat.name);

          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.itemRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: isIncome ? colors.accentLight : colors.borderLight,
                },
              ]}
              onPress={() => onEditExpense(item)}
              activeOpacity={0.7}
            >
              {/* Category Icon */}
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: (isIncome ? colors.safe : cat.color) + '20' },
                ]}
              >
                <Ionicons
                  name={(isIncome ? 'arrow-undo' : cat.icon) as any}
                  size={18}
                  color={isIncome ? colors.safe : cat.color}
                />
              </View>

              {/* Title & Metadata */}
              <View style={styles.itemInfo}>
                <View style={styles.topInfoRow}>
                  <Text
                    style={[styles.itemTitle, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {displayName}
                  </Text>
                  {isIncome ? (
                    <View
                      style={[
                        styles.incomeBadge,
                        { backgroundColor: colors.safeLight },
                      ]}
                    >
                      <Ionicons name="arrow-undo" size={9} color={colors.safe} />
                      <Text style={[styles.incomeBadgeText, { color: colors.safe }]}>
                        Refund / Offset
                      </Text>
                    </View>
                  ) : isMicro ? (
                    <View
                      style={[
                        styles.microBadge,
                        { backgroundColor: colors.warningLight },
                      ]}
                    >
                      <Ionicons name="flash" size={10} color={colors.warning} />
                      <Text
                        style={[
                          styles.microBadgeText,
                          { color: colors.warning },
                        ]}
                      >
                        Micro UPI
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.bottomInfoRow}>
                  <Text style={[styles.itemDate, { color: colors.textMuted }]}>
                    {formatDateTime(item.timestamp)}
                  </Text>
                  {item.note && item.merchant && (
                    <Text
                      style={[styles.itemNote, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      • {item.note}
                    </Text>
                  )}
                </View>
              </View>

              {/* Amount & Delete Action */}
              <View style={styles.rightCol}>
                <Text
                  style={[
                    styles.amountText,
                    { color: isIncome ? colors.safe : colors.textPrimary },
                  ]}
                >
                  {isIncome ? '+' : '-'} {formatCurrency(item.amount, settings.currencySymbol)}
                </Text>

                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    confirmDelete(item.id, displayName);
                  }}
                  style={styles.deleteBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name="trash-outline"
                    size={14}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  typeFilterRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2,
    gap: 3,
  },
  typeFilterPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  typeFilterText: {
    fontSize: 10,
    fontWeight: '600',
  },
  searchContainer: {
    marginBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 8,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  itemInfo: {
    flex: 1,
    marginRight: 10,
  },
  topInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  incomeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  incomeBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  microBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  microBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  bottomInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  itemDate: {
    fontSize: 11,
  },
  itemNote: {
    fontSize: 11,
    flexShrink: 1,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  amountText: {
    fontSize: 15,
    fontWeight: '800',
  },
  deleteBtn: {
    padding: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  emptyAddBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
