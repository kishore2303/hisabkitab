import React from 'react';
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
import { THEME } from '../constants/theme';
import { Expense, UserSettings } from '../types/expense';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface InsightsModalProps {
  visible: boolean;
  onClose: () => void;
  expenses: Expense[];
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

export const InsightsModal: React.FC<InsightsModalProps> = ({
  visible,
  onClose,
  expenses,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  // Separate expenses vs income
  const expenseItems = expenses.filter((e) => e.type !== 'income');
  const incomeItems = expenses.filter((e) => e.type === 'income');

  const totalSpent = expenseItems.reduce((sum, e) => sum + e.amount, 0);
  const totalIncome = incomeItems.reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalIncome - totalSpent;

  const microExpenses = expenseItems.filter((e) => e.amount <= 100);
  const microTotal = microExpenses.reduce((sum, e) => sum + e.amount, 0);
  const microPercent =
    totalSpent > 0 ? Math.round((microTotal / totalSpent) * 100) : 0;
  const chaiCount = Math.round(microTotal / 15);

  // Category breakdown for expenses
  const categoryTotals: Record<string, number> = {};
  expenseItems.forEach((e) => {
    categoryTotals[e.categoryId] =
      (categoryTotals[e.categoryId] || 0) + e.amount;
  });

  const sortedCategories = Object.entries(categoryTotals).sort(
    ([, a], [, b]) => b - a
  );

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
                <Ionicons name="pie-chart" size={18} color={colors.accent} />
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                  Financial Balance & Insights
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
              {/* Money In vs Money Out Summary */}
              <View
                style={[
                  styles.inOutCard,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <View style={styles.inOutCol}>
                  <Text style={[styles.inOutLabel, { color: colors.textMuted }]}>
                    TOTAL SPENT (OUT)
                  </Text>
                  <Text style={[styles.inOutSpent, { color: colors.textPrimary }]}>
                    {formatCurrency(totalSpent, settings.currencySymbol)}
                  </Text>
                </View>

                <View style={[styles.inOutDivider, { backgroundColor: colors.border }]} />

                <View style={styles.inOutCol}>
                  <Text style={[styles.inOutLabel, { color: colors.textMuted }]}>
                    CREDITS RECEIVED (IN)
                  </Text>
                  <Text style={[styles.inOutIncome, { color: colors.accent }]}>
                    +{formatCurrency(totalIncome, settings.currencySymbol)}
                  </Text>
                </View>
              </View>

              {/* Chai & Micro Leaks Card */}
              <View
                style={[
                  styles.chaiHighlightCard,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <View style={styles.chaiBadge}>
                  <Ionicons name="cafe" size={16} color={colors.warning} />
                  <Text style={[styles.chaiBadgeText, { color: colors.warning }]}>
                    UPI MICRO-LEAKS ANALYSIS
                  </Text>
                </View>

                <Text style={[styles.chaiBigText, { color: colors.textPrimary }]}>
                  {formatCurrency(microTotal, settings.currencySymbol)}
                </Text>
                <Text style={[styles.chaiSubText, { color: colors.textSecondary }]}>
                  Spent on {microExpenses.length} small payments (≤ {settings.currencySymbol}100).
                </Text>

                <View
                  style={[
                    styles.funEpiphanyBox,
                    { backgroundColor: colors.accentLight, borderColor: colors.accent },
                  ]}
                >
                  <Ionicons name="bulb-outline" size={18} color={colors.accent} />
                  <Text style={[styles.funEpiphanyText, { color: colors.accent }]}>
                    That's equivalent to{' '}
                    <Text style={{ fontWeight: '800' }}>{chaiCount} cutting chais</Text> or{' '}
                    <Text style={{ fontWeight: '800' }}>
                      {Math.round(microTotal / 35)} auto rides
                    </Text>
                    ! Small UPI payments make up {microPercent}% of your total spending.
                  </Text>
                </View>
              </View>

              {/* Progress Bar of Micro vs Major */}
              <View style={styles.progressSection}>
                <View style={styles.progressLabelRow}>
                  <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
                    Micro UPI (≤ {settings.currencySymbol}100)
                  </Text>
                  <Text style={[styles.progressValue, { color: colors.warning }]}>
                    {microPercent}%
                  </Text>
                </View>
                <View style={[styles.progressBarBg, { backgroundColor: colors.surfaceElevated }]}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        backgroundColor: colors.warning,
                        width: `${Math.min(100, microPercent)}%`,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Category Breakdown */}
              <View style={styles.categorySection}>
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                  WHERE YOUR SPENDING WENT
                </Text>

                {sortedCategories.map(([catId, amount]) => {
                  const cat = CATEGORIES[catId] || CATEGORIES.other;
                  const percent =
                    totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0;

                  return (
                    <View key={catId} style={styles.catRow}>
                      <View style={styles.catLeft}>
                        <View
                          style={[
                            styles.catIconWrap,
                            { backgroundColor: cat.color + '20' },
                          ]}
                        >
                          <Ionicons
                            name={cat.icon as any}
                            size={16}
                            color={cat.color}
                          />
                        </View>
                        <View>
                          <Text
                            style={[styles.catName, { color: colors.textPrimary }]}
                          >
                            {cat.name}
                          </Text>
                          <Text style={[styles.catPercent, { color: colors.textMuted }]}>
                            {percent}% of spending
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.catAmount, { color: colors.textPrimary }]}>
                        {formatCurrency(amount, settings.currencySymbol)}
                      </Text>
                    </View>
                  );
                })}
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
    maxHeight: '88%',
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
  inOutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  inOutCol: {
    flex: 1,
  },
  inOutDivider: {
    width: 1,
    height: 36,
    marginHorizontal: 12,
  },
  inOutLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  inOutSpent: {
    fontSize: 18,
    fontWeight: '800',
  },
  inOutIncome: {
    fontSize: 18,
    fontWeight: '800',
  },
  chaiHighlightCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  chaiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  chaiBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  chaiBigText: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
  },
  chaiSubText: {
    fontSize: 13,
    marginTop: 2,
    marginBottom: 12,
  },
  funEpiphanyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  funEpiphanyText: {
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
  progressSection: {
    marginBottom: 20,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressBarBg: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  categorySection: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#334155',
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  catIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 14,
    fontWeight: '600',
  },
  catPercent: {
    fontSize: 11,
    marginTop: 2,
  },
  catAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
});
