import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { Category, CategoryId, Expense, UserSettings } from '../types/expense';
import { getCategoryInfo } from '../constants/categories';
import {
  formatCurrency,
  formatDateTime,
} from '../utils/formatters';
import { WeeklyTrendChart } from './WeeklyTrendChart';

type InsightsPeriod = '7d' | 'month' | 'all';

interface YearMonth {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function getPrevYearMonth(ym: YearMonth): YearMonth {
  return ym.month === 0
    ? { year: ym.year - 1, month: 11 }
    : { year: ym.year, month: ym.month - 1 };
}

function getNextYearMonth(ym: YearMonth): YearMonth {
  return ym.month === 11
    ? { year: ym.year + 1, month: 0 }
    : { year: ym.year, month: ym.month + 1 };
}

function isInYearMonth(timestamp: number, ym: YearMonth): boolean {
  const d = new Date(timestamp);
  return d.getFullYear() === ym.year && d.getMonth() === ym.month;
}

interface InsightsViewProps {
  expenses: Expense[];
  settings: UserSettings;
  customCategories?: Category[];
  onEditExpense?: (expense: Expense) => void;
  theme?: 'dark' | 'light';
}

interface CategorySlice {
  catId: CategoryId;
  name: string;
  color: string;
  icon: string;
  amount: number;
  count: number;
  percent: number;
  items: Expense[];
  startAngle: number;
  sweepAngle: number;
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  expenses,
  settings,
  customCategories = [],
  onEditExpense,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [period, setPeriod] = useState<InsightsPeriod>('month');
  const [selectedCatId, setSelectedCatId] = useState<CategoryId | null>(null);
  const [microExpanded, setMicroExpanded] = useState(false);

  const nowDate = new Date();
  const currentYearMonth: YearMonth = {
    year: nowDate.getFullYear(),
    month: nowDate.getMonth(),
  };
  const [selectedMonth, setSelectedMonth] = useState<YearMonth>(currentYearMonth);

  const isCurrentSelectedMonth =
    selectedMonth.year === currentYearMonth.year &&
    selectedMonth.month === currentYearMonth.month;

  // Quick-jump month pills for months that have transactions + current month
  const availableMonths = useMemo(() => {
    const map = new Map<string, YearMonth>();
    const addYm = (ym: YearMonth) => {
      map.set(`${ym.year}-${ym.month}`, ym);
    };
    addYm(currentYearMonth);
    expenses.forEach((e) => {
      const d = new Date(e.timestamp);
      addYm({ year: d.getFullYear(), month: d.getMonth() });
    });
    return Array.from(map.values())
      .sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month))
      .slice(-6); // keep up to last 6 active months uncluttered
  }, [expenses]);

  const prevMonth = useMemo(() => getPrevYearMonth(selectedMonth), [selectedMonth]);

  // Filter expenses by selected period (and selectedMonth when period === 'month')
  const filteredExpenses = useMemo(() => {
    const now = Date.now();
    const sevenDaysAgo = now - 7 * 86_400_000;
    return expenses.filter((e) => {
      if (period === '7d') return e.timestamp >= sevenDaysAgo;
      if (period === 'month') return isInYearMonth(e.timestamp, selectedMonth);
      return true;
    });
  }, [expenses, period, selectedMonth]);

  // Previous month expenses for Month-over-Month comparison
  const prevMonthExpenseItems = useMemo(() => {
    if (period !== 'month') return [];
    return expenses.filter(
      (e) => e.type !== 'income' && isInYearMonth(e.timestamp, prevMonth)
    );
  }, [expenses, period, prevMonth]);

  const prevMonthTotalSpent = useMemo(
    () => prevMonthExpenseItems.reduce((sum, e) => sum + e.amount, 0),
    [prevMonthExpenseItems]
  );

  const prevMonthCategoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    prevMonthExpenseItems.forEach((e) => {
      const key = e.categoryId || 'other';
      totals[key] = (totals[key] || 0) + e.amount;
    });
    return totals;
  }, [prevMonthExpenseItems]);

  const expenseItems = useMemo(
    () => filteredExpenses.filter((e) => e.type !== 'income'),
    [filteredExpenses]
  );
  const incomeItems = useMemo(
    () => filteredExpenses.filter((e) => e.type === 'income'),
    [filteredExpenses]
  );

  const totalSpent = useMemo(
    () => expenseItems.reduce((sum, e) => sum + e.amount, 0),
    [expenseItems]
  );
  const totalIncome = useMemo(
    () => incomeItems.reduce((sum, e) => sum + e.amount, 0),
    [incomeItems]
  );

  const microExpenses = useMemo(
    () =>
      expenseItems
        .filter((e) => e.amount <= 100)
        .sort((a, b) => b.timestamp - a.timestamp),
    [expenseItems]
  );
  const microTotal = useMemo(
    () => microExpenses.reduce((sum, e) => sum + e.amount, 0),
    [microExpenses]
  );
  const microPercent =
    totalSpent > 0 ? Math.round((microTotal / totalSpent) * 100) : 0;

  const prevMonthMicroCount = useMemo(
    () => prevMonthExpenseItems.filter((e) => e.amount <= 100).length,
    [prevMonthExpenseItems]
  );

  const microCategoryBreakdown = useMemo(() => {
    const grouped: Record<string, { count: number; total: number }> = {};
    microExpenses.forEach((e) => {
      const key = e.categoryId || 'other';
      if (!grouped[key]) grouped[key] = { count: 0, total: 0 };
      grouped[key].count += 1;
      grouped[key].total += e.amount;
    });
    return Object.entries(grouped)
      .map(([catId, stats]) => ({
        catId,
        cat: getCategoryInfo(catId, customCategories),
        ...stats,
      }))
      .sort((a, b) => b.count - a.count);
  }, [microExpenses, customCategories]);
    totalSpent > 0 ? Math.round((microTotal / totalSpent) * 100) : 0;

  // Build sorted category slices for Donut Chart & breakdown rows
  const categorySlices: CategorySlice[] = useMemo(() => {
    const grouped: Record<string, Expense[]> = {};
    expenseItems.forEach((e) => {
      const key = e.categoryId || 'other';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(e);
    });

    const sorted = Object.entries(grouped)
      .map(([catId, items]) => {
        const amount = items.reduce((sum, i) => sum + i.amount, 0);
        const cat = getCategoryInfo(catId, customCategories);
        return {
          catId: catId as CategoryId,
          name: cat.name,
          color: cat.color,
          icon: cat.icon,
          amount,
          count: items.length,
          percent: totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0,
          items: items.sort((a, b) => b.amount - a.amount),
        };
      })
      .sort((a, b) => b.amount - a.amount);

    let runningAngle = -90; // Start at 12 o'clock
    return sorted.map((s) => {
      const sweep = totalSpent > 0 ? (s.amount / totalSpent) * 360 : 0;
      const slice: CategorySlice = {
        ...s,
        startAngle: runningAngle,
        sweepAngle: sweep,
      };
      runningAngle += sweep;
      return slice;
    });
  }, [expenseItems, totalSpent]);

  const activeSlice = useMemo(
    () => categorySlices.find((s) => s.catId === selectedCatId) || null,
    [categorySlices, selectedCatId]
  );

  const handleSelectCategory = (catId: CategoryId) => {
    if (settings.enableHaptics) {
      try {
        Haptics.selectionAsync();
      } catch {}
    }
    setSelectedCatId((prev) => (prev === catId ? null : catId));
  };

  // SVG Donut geometry
  const size = 196;
  const center = size / 2;
  const radius = 72;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;
  const gapPx = categorySlices.length > 1 ? 3 : 0;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Period Switcher */}
      <View
        style={[
          styles.periodBar,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {(
          [
            { id: '7d', label: 'Last 7 Days' },
            { id: 'month', label: 'Monthly' },
            { id: 'all', label: 'All Time' },
          ] as { id: InsightsPeriod; label: string }[]
        ).map((p) => {
          const isActive = period === p.id;
          return (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.periodPill,
                isActive && { backgroundColor: colors.accent },
              ]}
              onPress={() => {
                setPeriod(p.id);
                setSelectedCatId(null);
              }}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.periodText,
                  { color: isActive ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {p.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Month Stepper & Month-over-Month Comparison */}
      {period === 'month' && (
        <View style={styles.monthSection}>
          <View
            style={[
              styles.monthStepperCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              style={[styles.monthArrowBtn, { backgroundColor: colors.surfaceElevated }]}
              onPress={() => {
                setSelectedMonth((m) => getPrevYearMonth(m));
                setSelectedCatId(null);
              }}
              activeOpacity={0.7}
              accessibilityLabel="Previous month"
            >
              <Ionicons name="chevron-back" size={16} color={colors.textPrimary} />
            </TouchableOpacity>

            <View style={styles.monthCenter}>
              <Text style={[styles.monthTitle, { color: colors.textPrimary }]}>
                {SHORT_MONTHS[selectedMonth.month]} {selectedMonth.year}
              </Text>
              {prevMonthTotalSpent > 0 ? (
                (() => {
                  const diff = totalSpent - prevMonthTotalSpent;
                  const pct = Math.round(
                    (Math.abs(diff) / prevMonthTotalSpent) * 100
                  );
                  const prevLabel = SHORT_MONTHS[prevMonth.month];
                  const isDown = diff < 0;
                  const isSame = diff === 0;
                  return (
                    <View
                      style={[
                        styles.momBadge,
                        {
                          backgroundColor: isSame
                            ? colors.surfaceElevated
                            : isDown
                            ? colors.accentLight
                            : colors.dangerLight,
                        },
                      ]}
                    >
                      <Ionicons
                        name={
                          isSame
                            ? 'remove-outline'
                            : isDown
                            ? 'trending-down'
                            : 'trending-up'
                        }
                        size={12}
                        color={
                          isSame
                            ? colors.textSecondary
                            : isDown
                            ? colors.accent
                            : colors.danger
                        }
                      />
                      <Text
                        style={[
                          styles.momBadgeText,
                          {
                            color: isSame
                              ? colors.textSecondary
                              : isDown
                              ? colors.accent
                              : colors.danger,
                          },
                        ]}
                      >
                        {isSame
                          ? `Same as ${prevLabel}`
                          : `${pct}% ${isDown ? 'less' : 'more'} vs ${prevLabel}`}
                      </Text>
                    </View>
                  );
                })()
              ) : (
                <Text style={[styles.momEmptyText, { color: colors.textMuted }]}>
                  No {SHORT_MONTHS[prevMonth.month]} data to compare
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.monthArrowBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  opacity: isCurrentSelectedMonth ? 0.35 : 1,
                },
              ]}
              disabled={isCurrentSelectedMonth}
              onPress={() => {
                setSelectedMonth((m) => getNextYearMonth(m));
                setSelectedCatId(null);
              }}
              activeOpacity={0.7}
              accessibilityLabel="Next month"
            >
              <Ionicons name="chevron-forward" size={16} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {availableMonths.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.monthChipsScroll}
            >
              {availableMonths.map((ym) => {
                const isSelected =
                  ym.year === selectedMonth.year && ym.month === selectedMonth.month;
                return (
                  <TouchableOpacity
                    key={`${ym.year}-${ym.month}`}
                    style={[
                      styles.monthChip,
                      {
                        backgroundColor: isSelected ? colors.accent : colors.surface,
                        borderColor: isSelected ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => {
                      setSelectedMonth(ym);
                      setSelectedCatId(null);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.monthChipText,
                        { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {SHORT_MONTHS[ym.month]} {String(ym.year).slice(-2)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}

      {/* Interactive Category Donut Chart Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="pie-chart-outline" size={16} color={colors.accent} />
            <Text style={[styles.cardTitle, { color: colors.textSecondary }]}>
              SPENDING BY CATEGORY
            </Text>
          </View>
          {activeSlice && (
            <TouchableOpacity
              onPress={() => setSelectedCatId(null)}
              activeOpacity={0.7}
            >
              <Text style={[styles.clearFilterText, { color: colors.accent }]}>
                Show All
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {totalSpent === 0 ? (
          <View style={styles.emptyChartBox}>
            <Svg width={size} height={size}>
              <Circle
                cx={center}
                cy={center}
                r={radius}
                stroke={colors.surfaceElevated}
                strokeWidth={strokeWidth}
                fill="none"
              />
            </Svg>
            <View style={styles.donutCenterOverlay} pointerEvents="none">
              <Text style={[styles.donutCenterLabel, { color: colors.textMuted }]}>
                No Spends
              </Text>
              <Text style={[styles.donutCenterValue, { color: colors.textSecondary }]}>
                {formatCurrency(0, settings.currencySymbol)}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.donutWrap}>
            <Svg width={size} height={size}>
              <G>
                {categorySlices.map((slice) => {
                  const rawArc = (slice.sweepAngle / 360) * circumference;
                  const arcLength = Math.max(2, rawArc - gapPx);
                  const isSelected = activeSlice?.catId === slice.catId;
                  const isDimmed = activeSlice !== null && !isSelected;

                  return (
                    <Circle
                      key={slice.catId}
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={isSelected ? strokeWidth + 6 : strokeWidth}
                      strokeDasharray={`${arcLength} ${circumference - arcLength}`}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.3 : 1}
                      rotation={slice.startAngle}
                      origin={`${center}, ${center}`}
                      onPress={() => handleSelectCategory(slice.catId)}
                    />
                  );
                })}
              </G>
            </Svg>

            {/* Center Readout */}
            <View style={styles.donutCenterOverlay} pointerEvents="none">
              <Text
                style={[
                  styles.donutCenterLabel,
                  { color: activeSlice ? activeSlice.color : colors.textMuted },
                ]}
                numberOfLines={1}
              >
                {activeSlice ? activeSlice.name : 'Total Spent'}
              </Text>
              <Text
                style={[styles.donutCenterValue, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {formatCurrency(
                  activeSlice ? activeSlice.amount : totalSpent,
                  settings.currencySymbol
                )}
              </Text>
              <Text style={[styles.donutCenterSub, { color: colors.textSecondary }]}>
                {activeSlice
                  ? `${activeSlice.percent}% • ${activeSlice.count} txns`
                  : `${expenseItems.length} transactions`}
              </Text>
            </View>
          </View>
        )}

        <Text style={[styles.tapHint, { color: colors.textMuted }]}>
          Tap any slice or category row to inspect top spends
        </Text>

        {/* Category Breakdown Rows with Proportional Bars + Inline Drill-down */}
        <View style={styles.catList}>
          {categorySlices.map((slice) => {
            const isExpanded = activeSlice?.catId === slice.catId;
            return (
              <View key={slice.catId} style={styles.catItemWrap}>
                <TouchableOpacity
                  style={[
                    styles.catRow,
                    isExpanded && {
                      backgroundColor: colors.surfaceElevated,
                      borderRadius: 12,
                      paddingHorizontal: 10,
                      marginHorizontal: -10,
                    },
                  ]}
                  onPress={() => handleSelectCategory(slice.catId)}
                  activeOpacity={0.75}
                >
                  <View style={styles.catRowTop}>
                    <View style={styles.catLeft}>
                      <View
                        style={[
                          styles.catIconWrap,
                          { backgroundColor: slice.color + '22' },
                        ]}
                      >
                        <Ionicons
                          name={slice.icon as any}
                          size={15}
                          color={slice.color}
                        />
                      </View>
                      <View>
                        <Text
                          style={[styles.catName, { color: colors.textPrimary }]}
                        >
                          {slice.name}
                        </Text>
                        <Text style={[styles.catMeta, { color: colors.textMuted }]}>
                          {slice.count} {slice.count === 1 ? 'spend' : 'spends'} •{' '}
                          {slice.percent}%
                          {period === 'month' && prevMonthTotalSpent > 0 && (() => {
                            const prevAmt = prevMonthCategoryTotals[slice.catId] || 0;
                            const diff = slice.amount - prevAmt;
                            const prevLabel = SHORT_MONTHS[prevMonth.month];
                            if (prevAmt === 0) return ` • New vs ${prevLabel}`;
                            if (diff === 0) return ` • Same as ${prevLabel}`;
                            const sign = diff > 0 ? '+' : '-';
                            return ` • ${sign}${formatCurrency(Math.abs(diff), settings.currencySymbol)} vs ${prevLabel}`;
                          })()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.catRight}>
                      <Text
                        style={[styles.catAmount, { color: colors.textPrimary }]}
                      >
                        {formatCurrency(slice.amount, settings.currencySymbol)}
                      </Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color={colors.textMuted}
                      />
                    </View>
                  </View>

                  {/* Proportional Visual Bar */}
                  <View
                    style={[
                      styles.catBarTrack,
                      { backgroundColor: colors.surfaceElevated },
                    ]}
                  >
                    <View
                      style={[
                        styles.catBarFill,
                        {
                          backgroundColor: slice.color,
                          width: `${Math.max(3, slice.percent)}%`,
                        },
                      ]}
                    />
                  </View>
                </TouchableOpacity>

                {/* Inline Drill-Down Transactions */}
                {isExpanded && (
                  <View
                    style={[
                      styles.drillDownBox,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.drillDownHeader,
                        { color: colors.textSecondary },
                      ]}
                    >
                      TOP {slice.name.toUpperCase()} SPENDS
                    </Text>
                    {slice.items.slice(0, 6).map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.drillRow}
                        onPress={() => onEditExpense?.(item)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.drillLeft}>
                          <Text
                            style={[
                              styles.drillMerchant,
                              { color: colors.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {item.merchant || item.note}
                          </Text>
                          <Text
                            style={[
                              styles.drillDate,
                              { color: colors.textMuted },
                            ]}
                          >
                            {formatDateTime(item.timestamp)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.drillAmount,
                            { color: colors.textPrimary },
                          ]}
                        >
                          {formatCurrency(item.amount, settings.currencySymbol)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* 7-Day Trend Bar Chart */}
      <WeeklyTrendChart
        expenses={expenses}
        settings={settings}
        theme={theme}
      />

      {/* Money In vs Money Out Summary */}
      <View
        style={[
          styles.inOutCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.inOutCol}>
          <Text style={[styles.inOutLabel, { color: colors.textMuted }]}>
            TOTAL SPENT (OUT)
          </Text>
          <Text style={[styles.inOutValue, { color: colors.textPrimary }]}>
            {formatCurrency(totalSpent, settings.currencySymbol)}
          </Text>
        </View>
        <View style={[styles.inOutDivider, { backgroundColor: colors.border }]} />
        <View style={styles.inOutCol}>
          <Text style={[styles.inOutLabel, { color: colors.textMuted }]}>
            CREDITS (IN)
          </Text>
          <Text style={[styles.inOutValue, { color: colors.safe }]}>
            +{formatCurrency(totalIncome, settings.currencySymbol)}
          </Text>
        </View>
      </View>

      {/* Micro-UPI Leaks Card (Expandable Cross-Category Spotlight) */}
      <TouchableOpacity
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
        onPress={() => setMicroExpanded((prev) => !prev)}
        activeOpacity={0.8}
      >
        <View style={styles.microHeaderRow}>
          <View style={styles.microHeader}>
            <Ionicons name="flash" size={16} color={colors.warning} />
            <Text style={[styles.microBadgeText, { color: colors.warning }]}>
              MICRO-UPI TRACKER (≤ {settings.currencySymbol}100)
            </Text>
          </View>
          <Ionicons
            name={microExpanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.textMuted}
          />
        </View>

        <View style={styles.microRow}>
          <Text style={[styles.microBig, { color: colors.textPrimary }]}>
            {formatCurrency(microTotal, settings.currencySymbol)}
          </Text>
          <Text style={[styles.microPercent, { color: colors.warning }]}>
            {microExpenses.length} txns • {microPercent}% of spend
          </Text>
        </View>

        <Text style={[styles.microSub, { color: colors.textSecondary }]}>
          All ≤ {settings.currencySymbol}100 spends across categories
          {period === 'month' && prevMonthTotalSpent > 0
            ? ` • ${microExpenses.length} vs ${prevMonthMicroCount} in ${SHORT_MONTHS[prevMonth.month]}`
            : ` (~${Math.round(microTotal / 15)} cutting chais)`}
          . Tap to {microExpanded ? 'hide' : 'inspect'}.
        </Text>

        {microExpanded && microExpenses.length > 0 && (
          <View
            style={[
              styles.microExpandedBox,
              { borderTopColor: colors.border },
            ]}
          >
            {/* Category Breakdown Pills (sums strictly to microExpenses.length) */}
            <View style={styles.microSplitRow}>
              {microCategoryBreakdown.map((item) => (
                <View
                  key={item.catId}
                  style={[
                    styles.microSplitPill,
                    {
                      backgroundColor: item.cat.color + '18',
                      borderColor: item.cat.color + '44',
                    },
                  ]}
                >
                  <Text style={[styles.microSplitText, { color: item.cat.color }]}>
                    {item.cat.name}: {item.count} ({formatCurrency(item.total, settings.currencySymbol)})
                  </Text>
                </View>
              ))}
            </View>

            {/* Recent Micro-UPI Transactions */}
            {microExpenses.slice(0, 10).map((item) => {
              const cat = getCategoryInfo(item.categoryId, customCategories);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.drillRow}
                  onPress={() => onEditExpense?.(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.drillLeft}>
                    <Text
                      style={[styles.drillMerchant, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {item.merchant || item.note || cat.name}
                    </Text>
                    <Text style={[styles.drillDate, { color: colors.textMuted }]}>
                      {cat.name} • {formatDateTime(item.timestamp)}
                    </Text>
                  </View>
                  <Text style={[styles.drillAmount, { color: colors.textPrimary }]}>
                    {formatCurrency(item.amount, settings.currencySymbol)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
    gap: 12,
  },
  periodBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  periodPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '700',
  },
  monthSection: {
    gap: 8,
  },
  monthStepperCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  momBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  momBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  momEmptyText: {
    fontSize: 11,
  },
  monthChipsScroll: {
    paddingHorizontal: 16,
    gap: 6,
  },
  monthChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  monthChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    marginHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyChartBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  donutWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  donutCenterOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: 118,
  },
  donutCenterLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  donutCenterValue: {
    fontSize: 19,
    fontWeight: '800',
    marginTop: 2,
  },
  donutCenterSub: {
    fontSize: 10,
    marginTop: 2,
  },
  tapHint: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  catList: {
    gap: 10,
  },
  catItemWrap: {
    gap: 6,
  },
  catRow: {
    paddingVertical: 6,
    gap: 6,
  },
  catRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 14,
    fontWeight: '700',
  },
  catMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  catRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  catAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
  catBarTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  catBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  drillDownBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  drillDownHeader: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  drillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  drillLeft: {
    flex: 1,
    paddingRight: 10,
  },
  drillMerchant: {
    fontSize: 12,
    fontWeight: '600',
  },
  drillDate: {
    fontSize: 10,
  },
  drillAmount: {
    fontSize: 12,
    fontWeight: '700',
  },
  inOutCard: {
    marginHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inOutCol: {
    flex: 1,
    alignItems: 'center',
  },
  inOutDivider: {
    width: 1,
    height: 34,
  },
  inOutLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  inOutValue: {
    fontSize: 17,
    fontWeight: '800',
  },
  microHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  microHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  microExpandedBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  microSplitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  microSplitPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  microSplitText: {
    fontSize: 11,
    fontWeight: '700',
  },
  microBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  microRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  microBig: {
    fontSize: 22,
    fontWeight: '800',
  },
  microPercent: {
    fontSize: 12,
    fontWeight: '700',
  },
  microSub: {
    fontSize: 12,
    marginTop: 4,
  },
});
