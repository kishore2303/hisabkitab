import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { ParsedSmsResult } from '../utils/smsParser';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface ClipboardBannerProps {
  parsed: ParsedSmsResult;
  currencySymbol: string;
  onConfirm: () => void;
  onDismiss: () => void;
  theme?: 'dark' | 'light';
}

export const ClipboardBanner: React.FC<ClipboardBannerProps> = ({
  parsed,
  currencySymbol,
  onConfirm,
  onDismiss,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const cat = CATEGORIES[parsed.suggestedCategory] || CATEGORIES.other;

  if (!parsed.amount) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: colors.accent,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.leftTitleRow}>
          <View style={[styles.iconWrap, { backgroundColor: colors.accentLight }]}>
            <Ionicons name="sparkles" size={14} color={colors.accent} />
          </View>
          <Text style={[styles.headerText, { color: colors.accent }]}>
            UPI Alert Detected in Clipboard
          </Text>
        </View>

        <TouchableOpacity onPress={onDismiss} style={styles.dismissBtn}>
          <Ionicons name="close" size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      <View style={styles.contentRow}>
        <View style={styles.detailsCol}>
          <Text style={[styles.amountText, { color: colors.textPrimary }]}>
            {formatCurrency(parsed.amount, currencySymbol)}
          </Text>
          <Text style={[styles.merchantText, { color: colors.textSecondary }]} numberOfLines={1}>
            To: <Text style={{ fontWeight: '700', color: colors.textPrimary }}>{parsed.merchant || 'UPI Transfer'}</Text>
          </Text>
        </View>

        <View style={styles.actionCol}>
          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: colors.accent }]}
            onPress={onConfirm}
            activeOpacity={0.8}
          >
            <Ionicons name="checkmark" size={15} color="#FFFFFF" />
            <Text style={styles.confirmBtnText}>Log in 1 Tap</Text>
          </TouchableOpacity>
        </View>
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
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leftTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  dismissBtn: {
    padding: 2,
  },
  contentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailsCol: {
    flex: 1,
    marginRight: 10,
  },
  amountText: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  merchantText: {
    fontSize: 12,
    marginTop: 2,
  },
  actionCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
