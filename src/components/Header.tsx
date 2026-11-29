import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { StreakData } from '../types/expense';

interface HeaderProps {
  streak: StreakData;
  onOpenEveningSweep: () => void;
  onOpenSmartPaste: () => void;
  onOpenScreenshotScan?: () => void;
  onOpenSettings: () => void;
  theme?: 'dark' | 'light';
}

export const Header: React.FC<HeaderProps> = ({
  streak,
  onOpenEveningSweep,
  onOpenSmartPaste,
  onOpenScreenshotScan,
  onOpenSettings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  return (
    <View style={[styles.container, { borderBottomColor: colors.borderLight }]}>
      {/* Left: Brand Identity */}
      <View style={styles.left}>
        <View style={[styles.logoIconBg, { backgroundColor: colors.accentLight }]}>
          <Ionicons name="flash" size={17} color={colors.accent} />
        </View>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          hisab<Text style={{ color: colors.accent }}>kitab</Text>
        </Text>
      </View>

      {/* Right: Focused Actions (Streak Flame + Paste SMS + Settings) */}
      <View style={styles.actions}>
        {/* Streak Flame Pill */}
        <TouchableOpacity
          style={[styles.streakBadge, { backgroundColor: colors.warningLight }]}
          onPress={onOpenEveningSweep}
          activeOpacity={0.7}
          accessibilityLabel="Daily Streak"
        >
          <Ionicons name="flame" size={14} color={colors.warning} />
          <Text style={[styles.streakText, { color: colors.warning }]}>
            {streak.currentStreak}d
          </Text>
        </TouchableOpacity>

        {/* Smart Paste SMS */}
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenSmartPaste}
          accessibilityLabel="Paste UPI SMS"
          activeOpacity={0.7}
        >
          <Ionicons name="clipboard-outline" size={17} color={colors.accent} />
        </TouchableOpacity>

        {/* Smart Import: Statements & Receipts */}
        {onOpenScreenshotScan && (
          <TouchableOpacity
            style={[styles.importPill, { backgroundColor: colors.accentLight }]}
            onPress={onOpenScreenshotScan}
            accessibilityLabel="Import Statements & Receipts"
            activeOpacity={0.7}
          >
            <Ionicons name="document-text-outline" size={14} color={colors.accent} />
            <Text style={[styles.importPillText, { color: colors.accent }]}>Import</Text>
          </TouchableOpacity>
        )}

        {/* Settings & Hub */}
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
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoIconBg: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 36,
    borderRadius: 11,
  },
  importPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
