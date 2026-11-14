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

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Time Filter Tabs */}
      <View style={[styles.tabBar, { backgroundColor: colors.surfaceElevated }]}>
        {(['today', 'week', 'month'] as TimeFilter[]).map((t) => {
          const isActive = filter === t;
          const label = t === 'today' ? 'Today' : t === 'week' ? 'This Week' : 'This Month';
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

      {/* Main Figures: Spent vs Safe to Spend */}
      <View style={styles.statsRow}>
        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            {filter === 'today' ? 'Spent Today' : filter === 'week' ? 'Spent This Week' : 'Spent This Month'}
          </Text>
          <Text style={[styles.statValue, { color: colors.textPrimary }]}>
            {formatCurrency(totalSpent, settings.currencySymbol)}
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Safe to Spend / Day</Text>
          <Text style={[styles.safeValue, { color: colors.accent }]}>
            {formatCurrency(safeDaily, settings.currencySymbol)}
          </Text>
        </View>
      </View>

      {/* Credits / Income Row (if any received) */}
      {totalIncome > 0 && (
        <View style={[styles.incomeBanner, { backgroundColor: colors.accentLight, borderColor: colors.accent }]}>
          <View style={styles.incomeLeft}>
            <Ionicons name="arrow-down-circle" size={16} color={colors.accent} />
            <Text style={[styles.incomeLabel, { color: colors.accent }]}>
              Credits & Money Received:
            </Text>
          </View>
          <Text style={[styles.incomeAmount, { color: colors.accent }]}>
            +{formatCurrency(totalIncome, settings.currencySymbol)}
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
    marginTop: 14,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statCol: {
    flex: 1,
  },
  divider: {
    width: 1,
    height: 40,
    marginHorizontal: 16,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  safeValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  incomeBanner: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  incomeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  incomeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  incomeAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
  microUpiBanner: {
    marginTop: 12,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
