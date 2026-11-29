import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect, Path, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { THEME } from '../constants/theme';
import { StreakData } from '../types/expense';

interface HeaderProps {
  streak: StreakData;
  onPressLogo?: () => void;
  onOpenEveningSweep: () => void;
  onOpenSmartPaste: () => void;
  onOpenScreenshotScan?: () => void;
  onOpenSettings: () => void;
  theme?: 'dark' | 'light';
}

export const Header: React.FC<HeaderProps> = ({
  streak,
  onPressLogo,
  onOpenEveningSweep,
  onOpenSmartPaste,
  onOpenScreenshotScan,
  onOpenSettings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  return (
    <View style={[styles.container, { borderBottomColor: colors.borderLight }]}>
      {/* Left: Clickable Brand Identity */}
      <TouchableOpacity
        style={styles.left}
        onPress={onPressLogo}
        disabled={!onPressLogo}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="HisabKitab Home"
      >
        <Svg width={32} height={32} viewBox="0 0 32 32">
          <Defs>
            <LinearGradient id="hkLogoGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={colors.accent} stopOpacity="1" />
              <Stop offset="100%" stopColor="#059669" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          {/* Rounded Ledger Badge */}
          <Rect x="1" y="1" width="30" height="30" rx="9" fill="url(#hkLogoGrad)" />
          {/* Subtle Ledger Spine Line */}
          <Line
            x1="8.5"
            y1="6.5"
            x2="8.5"
            y2="25.5"
            stroke="#FFFFFF"
            strokeOpacity="0.35"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Crisp Geometric Rupee Symbol (₹) */}
          <Path
            d="M12.5 9.5H22.5M12.5 13.5H22.5M12.5 9.5C16.2 9.5 18.5 11.1 18.5 13.5C18.5 16.1 16.1 17.6 12.5 17.6L19.8 23.5"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          Hisab<Text style={{ color: colors.accent }}>Kitab</Text>
        </Text>
      </TouchableOpacity>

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
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.6,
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
