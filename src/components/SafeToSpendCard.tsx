import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { TimeFilter, UserSettings } from '../types/expense';
import { formatCurrency } from '../utils/formatters';

interface SafeToSpendCardProps {
  totalSpent: number;
  totalIncome: number;
  netSpent: number;
  monthlyNetSpent?: number;
  microUpiSpent: number;
  microUpiCount: number;
  filter: TimeFilter;
  onFilterChange: (f: TimeFilter) => void;
  onOpenInsights?: () => void;
  onOpenSavedVault?: () => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

export const SafeToSpendCard: React.FC<SafeToSpendCardProps> = ({
  totalSpent,
  totalIncome,
  netSpent,
  monthlyNetSpent,
  microUpiSpent,
  microUpiCount,
  filter,
  onFilterChange,
  onOpenInsights,
  onOpenSavedVault,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  // Calendar dates
  const now = new Date();
  const currentDay = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - currentDay + 1);
  const monthName = now.toLocaleString('default', { month: 'long' });

  // Budget calculations
  const monthlyLimit = settings.monthlyBudget || 25000;
  // Effective spent for active filter (discretionary spending minus any refunds/offsets)
  const effectiveSpent = Math.max(0, totalSpent - totalIncome);
  // Monthly spend used for Monthly Budget Left & Safe Daily across ALL tabs
  const effectiveMonthlySpent = monthlyNetSpent ?? effectiveSpent;
  const remainingMonthlyBudget = monthlyLimit - effectiveMonthlySpent;
  const isOverBudget = remainingMonthlyBudget < 0;

  // Safe daily allowance
  const safeDaily = isOverBudget
    ? 0
    : Math.round(remainingMonthlyBudget / remainingDays);

  // Month progress pacing
  const monthElapsedPct = Math.min(100, Math.round((currentDay / daysInMonth) * 100));
  const budgetSpentPct = Math.min(
    100,
    Math.round((effectiveMonthlySpent / Math.max(1, monthlyLimit)) * 100)
  );

  // Target allowances for week and today
  const dailyTarget = Math.round(monthlyLimit / daysInMonth);
  const weeklyTarget = Math.round(dailyTarget * 7);

  // Determine budget pacing health
  let pacingStatus: 'safe' | 'caution' | 'critical' = 'safe';
  let pacingText = '● On Track';
  let pacingColor = colors.safe;

  if (isOverBudget) {
    pacingStatus = 'critical';
    pacingText = '🚨 Over Limit';
    pacingColor = colors.danger;
  } else if (budgetSpentPct > monthElapsedPct + 10) {
    pacingStatus = 'caution';
    pacingText = '⚠️ Spending Fast';
    pacingColor = colors.warning;
  } else {
    pacingStatus = 'safe';
    pacingText = '● Safe Pace';
    pacingColor = colors.safe;
  }

  // Filter-specific stats
  const isMonth = filter === 'month';
  const isToday = filter === 'today';
  const isWeek = filter === 'week';

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Top Bar: Time Switchers on Left + Shortcuts on Right */}
      <View style={styles.topHeaderRow}>
        <View style={[styles.tabBar, { backgroundColor: colors.surfaceElevated }]}>
          {(['month', 'week', 'today'] as TimeFilter[]).map((t) => {
            const isActive = filter === t;
            const label = t === 'month' ? 'This Month' : t === 'week' ? 'This Week' : 'Today';
            return (
              <TouchableOpacity
                key={t}
                style={[
                  styles.tabBtn,
                  isActive && { backgroundColor: colors.accent },
                ]}
                onPress={() => onFilterChange(t)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: isActive ? '#FFFFFF' : colors.textSecondary },
                    isActive && { fontWeight: '700' },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.shortcutsRow}>
          {onOpenSavedVault && (
            <TouchableOpacity
              style={[
                styles.shortcutPill,
                { backgroundColor: colors.surfaceElevated },
              ]}
              onPress={onOpenSavedVault}
              activeOpacity={0.7}
            >
              <Ionicons name="trophy-outline" size={13} color={colors.accent} />
              <Text style={[styles.shortcutText, { color: colors.accent }]}>
                Vault
              </Text>
            </TouchableOpacity>
          )}

          {onOpenInsights && (
            <TouchableOpacity
              style={[
                styles.shortcutPill,
                { backgroundColor: colors.surfaceElevated },
              ]}
              onPress={onOpenInsights}
              activeOpacity={0.7}
            >
              <Ionicons
                name="pie-chart-outline"
                size={13}
                color={colors.textSecondary}
              />
              <Text style={[styles.shortcutText, { color: colors.textSecondary }]}>
                Charts
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* MONTH VIEW: HERO BUDGET BURN RUNWAY */}
      {isMonth && (
        <View style={styles.budgetHero}>
          <View style={styles.budgetHeaderLine}>
            <Text style={[styles.periodLabel, { color: colors.textSecondary }]}>
              {monthName.toUpperCase()} BUDGET
            </Text>
            <View style={styles.daysBadge}>
              <Ionicons name="calendar-outline" size={11} color={colors.textMuted} />
              <Text style={[styles.daysLeftText, { color: colors.textMuted }]}>
                {remainingDays} days left
              </Text>
            </View>
          </View>

          {/* Large Hero Metric */}
          <View style={styles.heroAmountRow}>
            {isOverBudget ? (
              <View>
                <Text style={[styles.heroAmount, { color: colors.danger }]}>
                  {formatCurrency(Math.abs(remainingMonthlyBudget), settings.currencySymbol)}{' '}
                  <Text style={styles.heroSubText}>over budget</Text>
                </Text>
                <Text style={[styles.subNote, { color: colors.textMuted }]}>
                  Limit: {formatCurrency(monthlyLimit, settings.currencySymbol)} • Spent:{' '}
                  {formatCurrency(effectiveSpent, settings.currencySymbol)}
                </Text>
              </View>
            ) : (
              <View>
                <Text style={[styles.heroAmount, { color: colors.textPrimary }]}>
                  {formatCurrency(remainingMonthlyBudget, settings.currencySymbol)}{' '}
                  <Text style={[styles.heroSubText, { color: colors.textSecondary }]}>
                    left
                  </Text>
                </Text>
                <Text style={[styles.subNote, { color: colors.textMuted }]}>
                  of {formatCurrency(monthlyLimit, settings.currencySymbol)} monthly limit
                </Text>
              </View>
            )}

            {/* Pacing Badge */}
            <View
              style={[
                styles.pacingBadge,
                {
                  backgroundColor:
                    pacingStatus === 'safe'
                      ? colors.safeLight
                      : pacingStatus === 'caution'
                      ? colors.warningLight
                      : colors.dangerLight,
                },
              ]}
            >
              <Text style={[styles.pacingText, { color: pacingColor }]}>
                {pacingText}
              </Text>
            </View>
          </View>

          {/* Visual Progress Bar */}
          <View style={styles.progressBarWrapper}>
            <View
              style={[
                styles.progressBarBg,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.min(100, budgetSpentPct)}%`,
                    backgroundColor: pacingColor,
                  },
                ]}
              />
            </View>
          </View>

          {/* 3 Sub-Metrics: Spent So Far | Safe / Day | Pacing */}
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                Spent This Month
              </Text>
              <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                {formatCurrency(effectiveMonthlySpent, settings.currencySymbol)}
              </Text>
              <Text style={[styles.statSub, { color: colors.textSecondary }]}>
                {budgetSpentPct}% of limit
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                Safe Daily Runway
              </Text>
              <Text style={[styles.statValue, { color: colors.accent }]}>
                {formatCurrency(safeDaily, settings.currencySymbol)}
              </Text>
              <Text style={[styles.statSub, { color: colors.textSecondary }]}>
                per day for {remainingDays}d
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                Day of Month
              </Text>
              <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                Day {currentDay}
              </Text>
              <Text style={[styles.statSub, { color: colors.textSecondary }]}>
                {monthElapsedPct}% elapsed
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* TODAY VIEW */}
      {isToday && (
        <View style={styles.budgetHero}>
          <View style={styles.budgetHeaderLine}>
            <Text style={[styles.periodLabel, { color: colors.textSecondary }]}>
              TODAY'S SPENDING
            </Text>
            <Text style={[styles.daysLeftText, { color: colors.textMuted }]}>
              Daily Target: {formatCurrency(dailyTarget, settings.currencySymbol)}
            </Text>
          </View>

          <View style={styles.heroAmountRow}>
            <View>
              <Text style={[styles.heroAmount, { color: colors.textPrimary }]}>
                {formatCurrency(effectiveSpent, settings.currencySymbol)}
              </Text>
              <Text style={[styles.subNote, { color: colors.textMuted }]}>
                {isOverBudget
                  ? 'Monthly budget already exceeded'
                  : effectiveSpent <= safeDaily
                  ? `${formatCurrency(safeDaily - effectiveSpent, settings.currencySymbol)} remaining for today`
                  : `${formatCurrency(effectiveSpent - safeDaily, settings.currencySymbol)} over daily safe pace`}
              </Text>
            </View>

            <View
              style={[
                styles.pacingBadge,
                {
                  backgroundColor: isOverBudget
                    ? colors.dangerLight
                    : effectiveSpent <= safeDaily
                    ? colors.safeLight
                    : colors.warningLight,
                },
              ]}
            >
              <Text
                style={[
                  styles.pacingText,
                  {
                    color: isOverBudget
                      ? colors.danger
                      : effectiveSpent <= safeDaily
                      ? colors.safe
                      : colors.warning,
                  },
                ]}
              >
                {isOverBudget
                  ? '🚨 Monthly Over'
                  : effectiveSpent <= safeDaily
                  ? '● Within Target'
                  : '⚠️ Exceeded Daily'}
              </Text>
            </View>
          </View>

          {/* Progress Bar for Today */}
          <View style={styles.progressBarWrapper}>
            <View
              style={[
                styles.progressBarBg,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${
                      isOverBudget
                        ? 100
                        : Math.min(
                            100,
                            Math.round((effectiveSpent / Math.max(1, safeDaily || dailyTarget)) * 100)
                          )
                    }%`,
                    backgroundColor: isOverBudget
                      ? colors.danger
                      : effectiveSpent <= safeDaily
                      ? colors.safe
                      : colors.warning,
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                Safe / Day Allowance
              </Text>
              <Text style={[styles.statValue, { color: colors.accent }]}>
                {formatCurrency(safeDaily, settings.currencySymbol)}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                {isOverBudget ? 'Monthly Over Budget' : 'Monthly Budget Left'}
              </Text>
              <Text
                style={[
                  styles.statValue,
                  { color: isOverBudget ? colors.danger : colors.textPrimary },
                ]}
              >
                {isOverBudget
                  ? `${formatCurrency(Math.abs(remainingMonthlyBudget), settings.currencySymbol)} over`
                  : formatCurrency(remainingMonthlyBudget, settings.currencySymbol)}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* WEEK VIEW */}
      {isWeek && (
        <View style={styles.budgetHero}>
          <View style={styles.budgetHeaderLine}>
            <Text style={[styles.periodLabel, { color: colors.textSecondary }]}>
              THIS WEEK'S SPENDING
            </Text>
            <Text style={[styles.daysLeftText, { color: colors.textMuted }]}>
              Target: {formatCurrency(weeklyTarget, settings.currencySymbol)}
            </Text>
          </View>

          <View style={styles.heroAmountRow}>
            <View>
              <Text style={[styles.heroAmount, { color: colors.textPrimary }]}>
                {formatCurrency(effectiveSpent, settings.currencySymbol)}
              </Text>
              <Text style={[styles.subNote, { color: colors.textMuted }]}>
                Weekly target: {formatCurrency(weeklyTarget, settings.currencySymbol)}
              </Text>
            </View>

            <View
              style={[
                styles.pacingBadge,
                {
                  backgroundColor:
                    effectiveSpent <= weeklyTarget
                      ? colors.safeLight
                      : colors.warningLight,
                },
              ]}
            >
              <Text
                style={[
                  styles.pacingText,
                  {
                    color:
                      effectiveSpent <= weeklyTarget
                        ? colors.safe
                        : colors.warning,
                  },
                ]}
              >
                {effectiveSpent <= weeklyTarget ? '● On Track' : '⚠️ Heavy Week'}
              </Text>
            </View>
          </View>

          <View style={styles.progressBarWrapper}>
            <View
              style={[
                styles.progressBarBg,
                { backgroundColor: colors.surfaceElevated },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.min(
                      100,
                      Math.round((effectiveSpent / Math.max(1, weeklyTarget)) * 100)
                    )}%`,
                    backgroundColor:
                      effectiveSpent <= weeklyTarget ? colors.safe : colors.warning,
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                Daily Run Rate
              </Text>
              <Text style={[styles.statValue, { color: colors.accent }]}>
                {formatCurrency(Math.round(effectiveSpent / 7), settings.currencySymbol)}
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.statCol}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                {isOverBudget ? 'Monthly Over Budget' : 'Monthly Budget Left'}
              </Text>
              <Text
                style={[
                  styles.statValue,
                  { color: isOverBudget ? colors.danger : colors.textPrimary },
                ]}
              >
                {isOverBudget
                  ? `${formatCurrency(Math.abs(remainingMonthlyBudget), settings.currencySymbol)} over`
                  : formatCurrency(remainingMonthlyBudget, settings.currencySymbol)}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Refund/Credit Offset Footnote (if any) */}
      {totalIncome > 0 && (
        <View
          style={[
            styles.refundNoticeRow,
            { backgroundColor: colors.surfaceElevated },
          ]}
        >
          <Ionicons name="arrow-undo-outline" size={13} color={colors.accent} />
          <Text style={[styles.refundNoticeText, { color: colors.textSecondary }]}>
            Includes {formatCurrency(totalIncome, settings.currencySymbol)} in refunds/bill splits offsetting expenses
          </Text>
        </View>
      )}

      {/* Micro-UPI Callout */}
      <View
        style={[
          styles.microUpiBanner,
          { backgroundColor: colors.surfaceElevated },
        ]}
      >
        <View style={styles.microLeft}>
          <View
            style={[
              styles.microIconCircle,
              { backgroundColor: colors.accentLight },
            ]}
          >
            <Ionicons name="cafe" size={13} color={colors.accent} />
          </View>
          <View>
            <Text style={[styles.microTitle, { color: colors.textPrimary }]}>
              Small UPI Micro-Leaks ({microUpiCount})
            </Text>
            <Text style={[styles.microSub, { color: colors.textMuted }]}>
              Chai, autos & vendor payments ≤ {settings.currencySymbol}100
            </Text>
          </View>
        </View>
        <Text style={[styles.microAmount, { color: colors.textPrimary }]}>
          {formatCurrency(microUpiSpent, settings.currencySymbol)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2.5,
  },
  tabBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabBtnText: {
    fontSize: 11,
    fontWeight: '500',
  },
  shortcutsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  shortcutText: {
    fontSize: 11,
    fontWeight: '700',
  },
  budgetHero: {
    paddingVertical: 2,
  },
  budgetHeaderLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  periodLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  daysBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  daysLeftText: {
    fontSize: 11,
    fontWeight: '500',
  },
  heroAmountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  heroAmount: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  heroSubText: {
    fontSize: 15,
    fontWeight: '600',
  },
  subNote: {
    fontSize: 11,
    marginTop: 2,
  },
  pacingBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    alignItems: 'center',
  },
  pacingText: {
    fontSize: 11,
    fontWeight: '800',
  },
  progressBarWrapper: {
    marginBottom: 12,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    height: 32,
    marginHorizontal: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 3,
    textAlign: 'center',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statSub: {
    fontSize: 10,
    marginTop: 1,
  },
  refundNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  refundNoticeText: {
    fontSize: 10,
    fontWeight: '500',
    flex: 1,
  },
  microUpiBanner: {
    marginTop: 10,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  microLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  microIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  microTitle: {
    fontSize: 11,
    fontWeight: '600',
  },
  microSub: {
    fontSize: 9,
    marginTop: 1,
  },
  microAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
});
