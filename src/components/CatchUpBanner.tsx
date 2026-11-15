import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { StreakData, UserSettings } from '../types/expense';
import { formatCurrency } from '../utils/formatters';

interface CatchUpBannerProps {
  streak: StreakData;
  settings: UserSettings;
  onQuickCatchUp: (amount: number) => void;
  onOpenEveningSweep: () => void;
  onDismiss: () => void;
  theme?: 'dark' | 'light';
}

export const CatchUpBanner: React.FC<CatchUpBannerProps> = ({
  streak,
  settings,
  onQuickCatchUp,
  onOpenEveningSweep,
  onDismiss,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const suggestedAmount = 250; // Daily average petty cash estimate

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: colors.warning,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.leftRow}>
          <View style={[styles.flameIconBox, { backgroundColor: colors.warningLight }]}>
            <Ionicons name="flame" size={16} color={colors.warning} />
          </View>
          <View>
            <Text style={[styles.title, { color: colors.warning }]}>
              Keep Your {streak.currentStreak}-Day Streak Alive!
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Missed logging yesterday? No worries—zero guilt!
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={onDismiss} style={styles.closeBtn}>
          <Ionicons name="close" size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.quickCatchUpBtn, { backgroundColor: colors.accent }]}
          onPress={() => onQuickCatchUp(suggestedAmount)}
          activeOpacity={0.8}
        >
          <Ionicons name="flash" size={13} color="#FFFFFF" />
          <Text style={styles.quickCatchUpText}>
            1-Tap Log ~{formatCurrency(suggestedAmount, settings.currencySymbol)} Petty Fund
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.sweepBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={onOpenEveningSweep}
          activeOpacity={0.8}
        >
          <Text style={[styles.sweepBtnText, { color: colors.textPrimary }]}>
            30s Check-in
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  flameIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    padding: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickCatchUpBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 36,
    borderRadius: 10,
  },
  quickCatchUpText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  sweepBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
  },
  sweepBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
