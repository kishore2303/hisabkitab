import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';

interface HeaderProps {
  onOpenSmartPaste: () => void;
  onOpenInsights: () => void;
  onOpenSettings: () => void;
  theme?: 'dark' | 'light';
}

export const Header: React.FC<HeaderProps> = ({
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
          <View style={[styles.badge, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.badgeText, { color: colors.accent }]}>UPI Ready</Text>
          </View>
        </View>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Zero friction. No subscriptions.
        </Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenSmartPaste}
          accessibilityLabel="Smart Paste UPI SMS"
          activeOpacity={0.7}
        >
          <Ionicons name="clipboard-outline" size={19} color={colors.accent} />
          <Text style={[styles.actionBtnText, { color: colors.accent }]}>Paste SMS</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenInsights}
          accessibilityLabel="Spending Insights"
          activeOpacity={0.7}
        >
          <Ionicons name="pie-chart-outline" size={18} color={colors.textPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          onPress={onOpenSettings}
          accessibilityLabel="Settings"
          activeOpacity={0.7}
        >
          <Ionicons name="settings-outline" size={18} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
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
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
