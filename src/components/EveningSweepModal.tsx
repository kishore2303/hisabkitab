import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { Category, CategoryId, QuickChip, UserSettings } from '../types/expense';
import { getCategoryInfo } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface SweepItem {
  id: string;
  label: string;
  amount: number;
  categoryId: CategoryId;
  icon: string;
  selected: boolean;
}

interface EveningSweepModalProps {
  visible: boolean;
  onClose: () => void;
  quickChips: QuickChip[];
  onConfirmSweep: (items: { label: string; amount: number; categoryId: CategoryId }[]) => void;
  settings: UserSettings;
  customCategories?: Category[];
  theme?: 'dark' | 'light';
}

export const EveningSweepModal: React.FC<EveningSweepModalProps> = ({
  visible,
  onClose,
  quickChips,
  onConfirmSweep,
  settings,
  customCategories = [],
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  // Base sweep items combining quick chips + common everyday essentials
  const [items, setItems] = useState<SweepItem[]>([
    {
      id: 'sw-coffee',
      label: 'Filter Coffee / Tea & Snack',
      amount: 15,
      categoryId: 'food',
      icon: 'cafe',
      selected: false,
    },
    {
      id: 'sw-auto',
      label: 'Auto / Metro / Rapido',
      amount: 35,
      categoryId: 'commute',
      icon: 'car-sport',
      selected: false,
    },
    {
      id: 'sw-lunch',
      label: 'Meals / Tiffin / Lunch',
      amount: 150,
      categoryId: 'food',
      icon: 'fast-food',
      selected: false,
    },
    {
      id: 'sw-veggies',
      label: 'Weekly Veggies & Fruits',
      amount: 250,
      categoryId: 'groceries',
      icon: 'nutrition',
      selected: false,
    },
    {
      id: 'sw-coconut',
      label: 'Tender Coconut / Fresh Juice',
      amount: 50,
      categoryId: 'food',
      icon: 'leaf',
      selected: false,
    },
    {
      id: 'sw-milk',
      label: 'Milk Packet & Groceries',
      amount: 45,
      categoryId: 'groceries',
      icon: 'basket',
      selected: false,
    },
    {
      id: 'sw-parking',
      label: 'Parking / Toll Fee',
      amount: 20,
      categoryId: 'commute',
      icon: 'car',
      selected: false,
    },
  ]);

  const [customName, setCustomName] = useState('');
  const [customAmount, setCustomAmount] = useState('');

  const toggleItem = (id: string) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, selected: !it.selected } : it))
    );
  };

  const handleAddCustom = () => {
    const parsed = parseFloat(customAmount);
    if (!customName.trim() || !parsed || parsed <= 0) return;

    setItems((prev) => [
      ...prev,
      {
        id: `sw-custom-${Date.now()}`,
        label: customName.trim(),
        amount: parsed,
        categoryId: 'other',
        icon: 'flash',
        selected: true,
      },
    ]);
    setCustomName('');
    setCustomAmount('');
  };

  const selectedItems = items.filter((it) => it.selected);
  const totalAmount = selectedItems.reduce((sum, it) => sum + it.amount, 0);

  const handleConfirm = () => {
    if (selectedItems.length === 0) return;

    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }

    onConfirmSweep(
      selectedItems.map((it) => ({
        label: it.label,
        amount: it.amount,
        categoryId: it.categoryId,
      }))
    );

    // Reset selection
    setItems((prev) => prev.map((it) => ({ ...it, selected: false })));
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeContainer}>
          <View
            style={[
              styles.content,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <View style={[styles.headerIconWrap, { backgroundColor: colors.warningLight }]}>
                  <Ionicons name="moon" size={18} color={colors.warning} />
                </View>
                <View>
                  <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                    Evening 30s Check-in
                  </Text>
                  <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                    Tap what you spent today to wrap up your day & keep your streak!
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Items Checklist Grid */}
              <View style={styles.grid}>
                {items.map((it) => {
                  const cat = getCategoryInfo(it.categoryId, customCategories);
                  return (
                    <TouchableOpacity
                      key={it.id}
                      style={[
                        styles.itemCard,
                        {
                          backgroundColor: it.selected
                            ? colors.accentLight
                            : colors.surfaceElevated,
                          borderColor: it.selected ? colors.accent : colors.border,
                        },
                      ]}
                      onPress={() => toggleItem(it.id)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.cardLeft}>
                        <View
                          style={[
                            styles.checkbox,
                            {
                              backgroundColor: it.selected
                                ? colors.accent
                                : colors.surface,
                              borderColor: it.selected
                                ? colors.accent
                                : colors.border,
                            },
                          ]}
                        >
                          {it.selected && (
                            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                          )}
                        </View>
                        <View>
                          <Text
                            style={[
                              styles.itemLabel,
                              {
                                color: it.selected
                                  ? colors.textPrimary
                                  : colors.textPrimary,
                                fontWeight: it.selected ? '700' : '600',
                              },
                            ]}
                          >
                            {it.label}
                          </Text>
                          <Text style={[styles.itemSub, { color: colors.textMuted }]}>
                            {cat.name}
                          </Text>
                        </View>
                      </View>

                      <Text
                        style={[
                          styles.itemAmount,
                          {
                            color: it.selected ? colors.accent : colors.textPrimary,
                            fontWeight: '800',
                          },
                        ]}
                      >
                        {formatCurrency(it.amount, settings.currencySymbol)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Add Custom Quick Item */}
              <View
                style={[
                  styles.customRow,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <TextInput
                  style={[
                    styles.customNameInput,
                    { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                  placeholder="+ Custom item (e.g. Cigarettes, Pan)"
                  placeholderTextColor={colors.textMuted}
                  value={customName}
                  onChangeText={setCustomName}
                />
                <TextInput
                  style={[
                    styles.customAmountInput,
                    { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                  placeholder="₹ 20"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={customAmount}
                  onChangeText={setCustomAmount}
                />
                <TouchableOpacity
                  style={[styles.customAddBtn, { backgroundColor: colors.accent }]}
                  onPress={handleAddCustom}
                >
                  <Ionicons name="add" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </ScrollView>

            {/* Bottom Wrap Up Action */}
            <View style={styles.bottomBar}>
              <View style={styles.bottomSummary}>
                <Text style={[styles.bottomCountText, { color: colors.textMuted }]}>
                  {selectedItems.length} items checked
                </Text>
                <Text style={[styles.bottomTotalText, { color: colors.textPrimary }]}>
                  Total: {formatCurrency(totalAmount, settings.currencySymbol)}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.wrapUpBtn,
                  {
                    backgroundColor:
                      selectedItems.length > 0 ? colors.accent : colors.surfaceElevated,
                    borderColor: colors.border,
                    borderWidth: selectedItems.length > 0 ? 0 : 1,
                  },
                ]}
                disabled={selectedItems.length === 0}
                onPress={handleConfirm}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="flame"
                  size={18}
                  color={selectedItems.length > 0 ? '#FFFFFF' : colors.textMuted}
                />
                <Text
                  style={[
                    styles.wrapUpBtnText,
                    { color: selectedItems.length > 0 ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {selectedItems.length > 0
                    ? `Wrap Up & Save ${formatCurrency(totalAmount, settings.currencySymbol)}`
                    : 'Select today’s payments'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  content: {
    maxHeight: '92%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  headerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    gap: 8,
    marginBottom: 12,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: {
    fontSize: 13,
  },
  itemSub: {
    fontSize: 10,
    marginTop: 1,
  },
  itemAmount: {
    fontSize: 15,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  customNameInput: {
    flex: 2,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
  },
  customAmountInput: {
    width: 70,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '700',
  },
  customAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    marginTop: 10,
    gap: 8,
  },
  bottomSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  bottomCountText: {
    fontSize: 12,
  },
  bottomTotalText: {
    fontSize: 14,
    fontWeight: '800',
  },
  wrapUpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: 16,
  },
  wrapUpBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
