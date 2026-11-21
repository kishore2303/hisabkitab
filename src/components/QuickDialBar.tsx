import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { QuickChip, UserSettings } from '../types/expense';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface QuickDialBarProps {
  chips: QuickChip[];
  onTapChip: (chip: QuickChip) => void;
  onOpenCustomAdd: () => void;
  onOpenManageChips: () => void;
  onOpenMarketRun?: () => void;
  onOpenScreenshotScan?: () => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

export const QuickDialBar: React.FC<QuickDialBarProps> = ({
  chips,
  onTapChip,
  onOpenCustomAdd,
  onOpenManageChips,
  onOpenMarketRun,
  onOpenScreenshotScan,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  const handlePress = (chip: QuickChip) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        // Haptics fallback on web
      }
    }
    onTapChip(chip);
  };

  // Top 4 prominent cards
  const top4Chips = chips.slice(0, 4);
  // Remaining secondary chips
  const secondaryChips = chips.slice(4);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="flash" size={14} color={colors.accent} />
          <Text style={[styles.title, { color: colors.textSecondary }]}>
            1-TAP SPEED DIAL
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {onOpenScreenshotScan && (
            <TouchableOpacity onPress={onOpenScreenshotScan} style={styles.editAction} activeOpacity={0.7}>
              <Ionicons name="document-text-outline" size={13} color={colors.accent} />
              <Text style={[styles.actionText, { color: colors.accent, fontWeight: '700' }]}>
                Import
              </Text>
            </TouchableOpacity>
          )}

          {onOpenMarketRun && (
            <TouchableOpacity onPress={onOpenMarketRun} style={styles.editAction} activeOpacity={0.7}>
              <Ionicons name="cart-outline" size={13} color={colors.safe} />
              <Text style={[styles.actionText, { color: colors.safe, fontWeight: '700' }]}>
                Market
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={onOpenManageChips} style={styles.editAction}>
            <Ionicons name="options-outline" size={13} color={colors.textSecondary} />
            <Text style={[styles.actionText, { color: colors.textSecondary }]}>
              Customize
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onOpenCustomAdd} activeOpacity={0.7}>
            <Text style={[styles.customAction, { color: colors.accent }]}>
              + Custom
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* PROMINENT 2x2 GRID FOR TOP 4 HABITS */}
      <View style={styles.gridContainer}>
        {top4Chips.map((chip) => {
          const category = CATEGORIES[chip.categoryId] || CATEGORIES.other;
          return (
            <TouchableOpacity
              key={chip.id}
              style={[
                styles.gridCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => handlePress(chip)}
              activeOpacity={0.65}
            >
              <View style={styles.cardTopRow}>
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: category.color + '22' },
                  ]}
                >
                  <Ionicons
                    name={chip.icon as any || category.icon as any}
                    size={18}
                    color={category.color}
                  />
                </View>
                <View style={[styles.tapPill, { backgroundColor: colors.surfaceElevated }]}>
                  <Text style={[styles.tapPillText, { color: colors.textMuted }]}>
                    ± Tap
                  </Text>
                </View>
              </View>

              <View style={styles.cardBottomCol}>
                <Text
                  style={[styles.chipAmount, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {formatCurrency(chip.amount, settings.currencySymbol)}
                </Text>
                <Text
                  style={[styles.chipLabel, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {chip.label}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* SECONDARY CHIPS STRIP (IF ANY) */}
      {secondaryChips.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.secondaryList}
        >
          {secondaryChips.map((chip) => {
            const category = CATEGORIES[chip.categoryId] || CATEGORIES.other;
            return (
              <TouchableOpacity
                key={chip.id}
                style={[
                  styles.secondaryChipBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => handlePress(chip)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={chip.icon as any || category.icon as any}
                  size={14}
                  color={category.color}
                />
                <Text style={[styles.secondaryChipLabel, { color: colors.textPrimary }]}>
                  {chip.label}
                </Text>
                <Text style={[styles.secondaryChipAmount, { color: colors.accent }]}>
                  {formatCurrency(chip.amount, settings.currencySymbol)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 16,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  title: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontSize: 11,
    fontWeight: '600',
  },
  customAction: {
    fontSize: 11,
    fontWeight: '700',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  gridCard: {
    width: '48.5%',
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 13,
    justifyContent: 'space-between',
    minHeight: 96,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapPill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  tapPillText: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cardBottomCol: {
    gap: 2,
  },
  chipAmount: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  secondaryList: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingRight: 16,
  },
  secondaryChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryChipLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  secondaryChipAmount: {
    fontSize: 11,
    fontWeight: '800',
  },
});
