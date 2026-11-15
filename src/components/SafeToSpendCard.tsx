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

  // Calculate safe to spend today (accounting for credits/income)
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);
  const remainingBudget = Math.max(0, settings.monthlyBudget - netSpent);
  const safeDaily = Math.round(remainingBudget / remainingDays);

  const filterLabel = filter === 'today' ? 'Today' : filter === 'week' ? 'Week' : 'Month';

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Card Header: Tabs on Left + Insights & Vault Shortcuts on Right */}
      <View style={styles.topHeaderRow}>
        <View style={[styles.tabBar, { backgroundColor: colors.surfaceElevated }]}>
          {(['today', 'week', 'month'] as TimeFilter[]).map((t) => {
            const isActive = filter === t;
            const label = t === 'today' ? 'Today' : t === 'week' ? 'Week' : 'Month';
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
              style={[styles.shortcutPill, { backgroundColor: colors.surfaceElevated }]}
              onPress={onOpenSavedVault}
              activeOpacity={0.7}
            >
              <Ionicons name="trophy-outline" size={13} color={colors.accent} />
              <Text style={[styles.shortcutText, { color: colors.accent }]}>Vault</Text>
            </TouchableOpacity>
          )}

          {onOpenInsights && (
            <TouchableOpacity
              style={[styles.shortcutPill, { backgroundColor: colors.surfaceElevated }]}
              onPress={onOpenInsights}
              activeOpacity={0.7}
            >
              <Ionicons name="pie-chart-outline" size={13} color={colors.textSecondary} />
              <Text style={[styles.shortcutText, { color: colors.textSecondary }]}>Charts</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Main Figures: Spent vs Credits vs Daily Safe */}
      <View style={styles.statsRow}>
        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            Spent ({filterLabel})
          </Text>
          <Text style={[styles.statValue, { color: colors.textPrimary }]}>
            {formatCurrency(totalSpent, settings.currencySymbol)}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: colors.accent }]}>
            Credits ({filterLabel})
          </Text>
          <Text style={[styles.creditValue, { color: colors.accent }]}>
            +{formatCurrency(totalIncome, settings.currencySymbol)}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Safe / Day</Text>
          <Text style={[styles.safeValue, { color: colors.info }]}>
            {formatCurrency(safeDaily, settings.currencySymbol)}
          </Text>
        </View>
      </View>

      {/* Net Summary Bar */}
      {totalIncome > 0 && (
        <View style={[styles.netSummaryRow, { backgroundColor: colors.surfaceElevated }]}>
          <Text style={[styles.netSummaryLabel, { color: colors.textMuted }]}>
            Net Cash Flow ({filterLabel}):
          </Text>
          <Text
            style={[
              styles.netSummaryValue,
              { color: totalIncome >= totalSpent ? colors.accent : colors.warning },
            ]}
          >
            {totalIncome >= totalSpent ? '+' : '-'}
            {formatCurrency(Math.abs(totalIncome - totalSpent), settings.currencySymbol)}
          </Text>
        </View>
      )}

      {/* Micro-UPI Callout */}
      <View style={[styles.microUpiBanner, { backgroundColor: colors.surfaceElevated }]}>
        <View style={styles.microLeft}>
          <View style={[styles.microIconCircle, { backgroundColor: colors.warningLight }]}>
            <Ionicons name="cafe" size={14} color={colors.warning} />
          </View>
          <View>
            <Text style={[styles.microTitle, { color: colors.textPrimary }]}>
              Small UPI Micro-Spent ({microUpiCount})
            </Text>
            <Text style={[styles.microSub, { color: colors.textMuted }]}>
              Chai, autos & payments ≤ {settings.currencySymbol}100
            </Text>
          </View>
        </View>
        <Text style={[styles.microAmount, { color: colors.warning }]}>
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
    marginBottom: 14,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2.5,
  },
  tabBtn: {
    paddingHorizontal: 10,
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
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    height: 36,
    marginHorizontal: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
    textAlign: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  creditValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  safeValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  netSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  netSummaryLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  netSummaryValue: {
    fontSize: 12,
    fontWeight: '800',
  },
  microUpiBanner: {
    marginTop: 10,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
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
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  microTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  microSub: {
    fontSize: 10,
    marginTop: 1,
  },
  microAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
});
