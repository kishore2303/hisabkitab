import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { Expense, UserSettings } from '../types/expense';
import { formatCurrency, isSameDay } from '../utils/formatters';

interface WeeklyTrendChartProps {
  expenses: Expense[];
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

interface DayData {
  dayName: string;
  dateStr: string;
  timestamp: number;
  total: number;
  isToday: boolean;
}

export const WeeklyTrendChart: React.FC<WeeklyTrendChartProps> = ({
  expenses,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [selectedDay, setSelectedDay] = useState<DayData | null>(null);

  // Compute 7 days history (only expenses/spent count as spending)
  const days: DayData[] = [];
  const now = new Date();
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 6; i >= 0; i--) {
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() - i);
    const dayStart = new Date(
      targetDate.getFullYear(),
      targetDate.getMonth(),
      targetDate.getDate()
    ).getTime();

    const dayExpenses = expenses.filter(
      (e) => e.type !== 'income' && isSameDay(e.timestamp, dayStart)
    );
    const dayTotal = dayExpenses.reduce((sum, e) => sum + e.amount, 0);

    days.push({
      dayName: dayLabels[targetDate.getDay()],
      dateStr: `${targetDate.getDate()} ${targetDate.toLocaleDateString([], { month: 'short' })}`,
      timestamp: dayStart,
      total: dayTotal,
      isToday: i === 0,
    });
  }

  // Calculate scaling
  const dailyTarget = Math.round(settings.monthlyBudget / 30);
  const maxDayValue = Math.max(...days.map((d) => d.total), dailyTarget, 100);

  const activeDay = selectedDay || days[days.length - 1]; // Default to today

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="bar-chart-outline" size={16} color={colors.accent} />
          <Text style={[styles.title, { color: colors.textSecondary }]}>
            7-DAY SPENDING TREND
          </Text>
        </View>

        <View style={styles.dailyTargetBadge}>
          <Text style={[styles.dailyTargetText, { color: colors.textMuted }]}>
            Daily target: {formatCurrency(dailyTarget, settings.currencySymbol)}
          </Text>
        </View>
      </View>

      {/* Selected Day readout */}
      <View style={styles.selectedRow}>
        <Text style={[styles.selectedDate, { color: colors.textSecondary }]}>
          {activeDay.isToday ? 'Today' : activeDay.dateStr}
        </Text>
        <Text style={[styles.selectedTotal, { color: colors.textPrimary }]}>
          {formatCurrency(activeDay.total, settings.currencySymbol)}
        </Text>
      </View>

      {/* Bars Container */}
      <View style={styles.chartArea}>
        {/* Subtle horizontal guideline for target */}
        <View
          style={[
            styles.targetLine,
            {
              borderBottomColor: colors.border,
              bottom: `${Math.min(90, Math.max(15, (dailyTarget / maxDayValue) * 100))}%`,
            },
          ]}
        />

        <View style={styles.barsRow}>
          {days.map((d, index) => {
            const isSelected = activeDay.timestamp === d.timestamp;
            const heightPercent = Math.min(
              100,
              Math.max(6, (d.total / maxDayValue) * 100)
            );
            const isOverBudget = d.total > dailyTarget && d.total > 0;

            const barColor = d.isToday
              ? colors.accent
              : isOverBudget
              ? colors.warning
              : colors.info;

            return (
              <TouchableOpacity
                key={index}
                style={styles.barCol}
                onPress={() => setSelectedDay(d)}
                activeOpacity={0.7}
              >
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${heightPercent}%`,
                        backgroundColor: isSelected ? barColor : barColor + '88',
                        borderColor: isSelected ? '#FFFFFF' : 'transparent',
                        borderWidth: isSelected ? 1.5 : 0,
                      },
                    ]}
                  />
                </View>

                {/* Day label */}
                <Text
                  style={[
                    styles.dayLabel,
                    {
                      color: isSelected
                        ? colors.textPrimary
                        : colors.textSecondary,
                      fontWeight: isSelected || d.isToday ? '700' : '500',
                    },
                  ]}
                >
                  {d.dayName}
                </Text>

                {d.isToday && (
                  <View
                    style={[
                      styles.todayDot,
                      { backgroundColor: colors.accent },
                    ]}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  dailyTargetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  dailyTargetText: {
    fontSize: 10,
    fontWeight: '600',
  },
  selectedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 16,
  },
  selectedDate: {
    fontSize: 12,
    fontWeight: '500',
  },
  selectedTotal: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  chartArea: {
    height: 120,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  targetLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    zIndex: 1,
  },
  barsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 95,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barTrack: {
    width: 22,
    height: '80%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  dayLabel: {
    fontSize: 11,
    marginTop: 6,
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 3,
  },
});
