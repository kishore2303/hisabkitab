import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { StreakData } from '../types/expense';

interface HeaderProps {
  streak: StreakData;
  onOpenEveningSweep: () => void;
  onOpenSavedVault: () => void;
  onOpenSmartPaste: () => void;
  onOpenInsights: () => void;
  onOpenSettings: () => void;
  theme?: 'dark' | 'light';
}

export const Header: React.FC<HeaderProps> = ({
  streak,
  onOpenEveningSweep,
  onOpenSavedVault,
  onOpenSmartPaste,
  onOpenInsights,
  onOpenSettings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  return (
    <View style={[styles.container, { borderBottomColor: colors.borderLight }]}>
      <View style={styles.left}>
        <View style={styles.logoRow}>
          <View style={[styles.logoIconBg, { backgroundColor: colors.accentLight }]}>
            <Ionicons name="flash" size={18} color={colors.accent} />
          </View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>paisa</Text>

          {/* Gamified Streak Flame Badge */}
          <TouchableOpacity
            style={[styles.streakBadge, { backgroundColor: colors.warningLight }]}
            onPress={onOpenEveningSweep}
            activeOpacity={0.8}
          >
            <Ionicons name="flame" size={13} color={colors.warning} />
            <Text style={[styles.streakText, { color: colors.warning }]}>
              {streak.currentStreak}d streak
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Zero friction. 100% private.
        </Text>
      </View>

      <View style={styles.actions}>
        {/* Saved Impulses Victory Vault */}
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenSavedVault}
          accessibilityLabel="Saved Impulses"
          activeOpacity={0.7}
        >
          <Ionicons name="trophy-outline" size={16} color={colors.accent} />
          <Text style={[styles.actionBtnText, { color: colors.accent }]}>Saved</Text>
        </TouchableOpacity>

        {/* Evening 30s Sweep Button */}
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenEveningSweep}
          accessibilityLabel="Evening 30s Check-in"
          activeOpacity={0.7}
        >
          <Ionicons name="moon-outline" size={17} color={colors.warning} />
        </TouchableOpacity>

        {/* Smart Paste SMS */}
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenSmartPaste}
          accessibilityLabel="Paste SMS"
          activeOpacity={0.7}
        >
          <Ionicons name="clipboard-outline" size={17} color={colors.accent} />
        </TouchableOpacity>

        {/* Spending Insights */}
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenInsights}
          accessibilityLabel="Insights"
          activeOpacity={0.7}
        >
          <Ionicons name="pie-chart-outline" size={17} color={colors.textPrimary} />
        </TouchableOpacity>

        {/* Settings */}
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenSettings}
          accessibilityLabel="Settings"
          activeOpacity={0.7}
        >
          <Ionicons name="settings-outline" size={17} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  left: {
    flex: 1,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoIconBg: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  streakText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 10,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
