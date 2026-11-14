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

interface QuickDialBarProps {
  chips: QuickChip[];
  onTapChip: (chip: QuickChip) => void;
  onOpenCustomAdd: () => void;
  onOpenManageChips: () => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

export const QuickDialBar: React.FC<QuickDialBarProps> = ({
  chips,
  onTapChip,
  onOpenCustomAdd,
  onOpenManageChips,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  const handlePress = (chip: QuickChip) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Haptics fallback on web/unsupported
      }
    }
    onTapChip(chip);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="flash-outline" size={14} color={colors.accent} />
          <Text style={[styles.title, { color: colors.textSecondary }]}>
            1-TAP SPEED DIAL
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity onPress={onOpenManageChips} style={styles.editAction}>
            <Ionicons name="options-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.actionText, { color: colors.textSecondary }]}>
              Edit
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onOpenCustomAdd} activeOpacity={0.7}>
            <Text style={[styles.customAction, { color: colors.accent }]}>
              + Custom
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
      >
        {chips.map((chip) => {
          const category = CATEGORIES[chip.categoryId] || CATEGORIES.other;
          return (
            <TouchableOpacity
              key={chip.id}
              style={[
                styles.chipBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => handlePress(chip)}
              activeOpacity={0.65}
            >
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: category.color + '22' },
                ]}
              >
                <Ionicons
                  name={category.icon as any}
                  size={16}
                  color={category.color}
                />
              </View>
              <View style={styles.chipTextCol}>
                <Text
                  style={[styles.chipLabel, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {chip.label}
                </Text>
                <Text style={[styles.chipAmount, { color: colors.accent }]}>
                  {settings.currencySymbol}
                  {chip.amount}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 18,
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
    gap: 4,
  },
  title: {
    fontSize: 11,
    fontWeight: '700',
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
    fontSize: 12,
    fontWeight: '600',
  },
  customAction: {
    fontSize: 12,
    fontWeight: '600',
  },
  scrollList: {
    gap: 10,
    paddingRight: 16,
  },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    minWidth: 130,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTextCol: {
    flexShrink: 1,
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipAmount: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
});
