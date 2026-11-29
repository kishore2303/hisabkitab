import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect, Path, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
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
        <Svg width={34} height={34} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id="hkBgGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#1E293B" />
              <Stop offset="100%" stopColor="#111827" />
            </LinearGradient>
            <LinearGradient id="hkGreenArc" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#10B981" />
              <Stop offset="100%" stopColor="#16C784" />
            </LinearGradient>
          </Defs>
          {/* Rounded Squircle Badge */}
          <Rect
            x="2"
            y="2"
            width="60"
            height="60"
            rx="16"
            fill="url(#hkBgGrad)"
            stroke="#334155"
            strokeWidth="1.5"
          />
          {/* Left Emerald Arc (~180 deg) */}
          <Path
            d="M 28 11.5 A 20.5 20.5 0 0 0 28 52.5"
            stroke="url(#hkGreenArc)"
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Top-Right Teal Arc */}
          <Path
            d="M 35 11.8 A 20.5 20.5 0 0 1 46.5 17.5"
            stroke="#0E5E6F"
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Glowing Mint Dot on Top-Right Arc */}
          <Circle cx="44.2" cy="15.8" r="3.6" fill="#34D399" opacity="0.35" />
          <Circle cx="44.2" cy="15.8" r="2.2" fill="#34D399" />
          {/* Right Amber/Gold Arc */}
          <Path
            d="M 50.8 24 A 20.5 20.5 0 0 1 48.5 44"
            stroke="#F59E0B"
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Bottom-Right Teal Arc */}
          <Path
            d="M 43 49.5 A 20.5 20.5 0 0 1 35 52.2"
            stroke="#0E5E6F"
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Crisp White Rupee Symbol (₹) */}
          <Path
            d="M 25.5 22.5 H 39 M 25.5 28 H 39 M 25.5 22.5 C 31.2 22.5 34.5 24.8 34.5 28 C 34.5 31.6 31.2 33.8 25.5 33.8 L 35.8 43"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          Hisab<Text style={styles.titleLight}>Kitab</Text>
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
  titleLight: {
    fontWeight: '400',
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
