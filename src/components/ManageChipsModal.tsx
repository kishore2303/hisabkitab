import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { Category, CategoryId, QuickChip, UserSettings } from '../types/expense';
import { getAllCategoriesMap, getCategoryInfo } from '../constants/categories';

interface ManageChipsModalProps {
  visible: boolean;
  onClose: () => void;
  chips: QuickChip[];
  onSaveChips: (chips: QuickChip[]) => void;
  settings: UserSettings;
  customCategories?: Category[];
  theme?: 'dark' | 'light';
}

const PRESET_IDEAS = [
  { label: 'Weekly Veggies', amount: 250, categoryId: 'groceries' as CategoryId, icon: 'nutrition' },
  { label: 'Filter Coffee', amount: 20, categoryId: 'food' as CategoryId, icon: 'cafe' },
  { label: 'Tender Coconut', amount: 50, categoryId: 'food' as CategoryId, icon: 'leaf' },
  { label: 'Milk Packet', amount: 35, categoryId: 'groceries' as CategoryId, icon: 'basket' },
  { label: 'Auto Rickshaw', amount: 45, categoryId: 'commute' as CategoryId, icon: 'car-sport' },
  { label: 'Rapido Bike', amount: 35, categoryId: 'commute' as CategoryId, icon: 'bicycle' },
  { label: 'Meals / Tiffin', amount: 150, categoryId: 'food' as CategoryId, icon: 'fast-food' },
  { label: 'Parking Fee', amount: 20, categoryId: 'commute' as CategoryId, icon: 'car' },
];

export const ManageChipsModal: React.FC<ManageChipsModalProps> = ({
  visible,
  onClose,
  chips,
  onSaveChips,
  settings,
  customCategories = [],
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [newLabel, setNewLabel] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('food');

  const handleAddCustomChip = () => {
    const parsedAmount = parseFloat(newAmount);
    if (!newLabel.trim() || !parsedAmount || parsedAmount <= 0) {
      Alert.alert('Invalid Entry', 'Please enter a valid chip label and amount.');
      return;
    }

    const newChip: QuickChip = {
      id: `chip-${Date.now()}`,
      label: newLabel.trim(),
      amount: parsedAmount,
      categoryId: selectedCategory,
      icon: getCategoryInfo(selectedCategory, customCategories).icon || 'flash',
    };

    onSaveChips([...chips, newChip]);
    setNewLabel('');
    setNewAmount('');
  };

  const handleAddPreset = (preset: typeof PRESET_IDEAS[0]) => {
    const newChip: QuickChip = {
      id: `chip-${Date.now()}-${Math.random().toString(36).substr(2, 3)}`,
      label: preset.label,
      amount: preset.amount,
      categoryId: preset.categoryId,
      icon: preset.icon,
    };
    onSaveChips([...chips, newChip]);
  };

  const handleDeleteChip = (id: string) => {
    if (chips.length <= 1) {
      Alert.alert('Notice', 'You should have at least one speed dial chip.');
      return;
    }
    onSaveChips(chips.filter((c) => c.id !== id));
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
                <Ionicons name="flash" size={18} color={colors.accent} />
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                  Customize Speed Dial Chips
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Active Chips List */}
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                ACTIVE 1-TAP BUTTONS ({chips.length})
              </Text>

              <View style={styles.chipsGrid}>
                {chips.map((chip) => {
                  const cat = getCategoryInfo(chip.categoryId, customCategories);
                  return (
                    <View
                      key={chip.id}
                      style={[
                        styles.chipCard,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={styles.chipLeft}>
                        <View
                          style={[
                            styles.chipIconBox,
                            { backgroundColor: cat.color + '25' },
                          ]}
                        >
                          <Ionicons
                            name={cat.icon as any}
                            size={16}
                            color={cat.color}
                          />
                        </View>
                        <View>
                          <Text style={[styles.chipName, { color: colors.textPrimary }]}>
                            {chip.label}
                          </Text>
                          <Text style={[styles.chipCost, { color: colors.accent }]}>
                            {settings.currencySymbol}
                            {chip.amount} • {cat.name}
                          </Text>
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleDeleteChip(chip.id)}
                        style={styles.trashBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={16} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              {/* Add New Custom Chip Form */}
              <View
                style={[
                  styles.formCard,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.formTitle, { color: colors.textPrimary }]}>
                  + Create New Button
                </Text>

                <View style={styles.inputRow}>
                  <TextInput
                    style={[
                      styles.inputFlex,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        color: colors.textPrimary,
                      },
                    ]}
                    placeholder="Label (e.g. Coconut)"
                    placeholderTextColor={colors.textMuted}
                    value={newLabel}
                    onChangeText={setNewLabel}
                  />

                  <TextInput
                    style={[
                      styles.amountInput,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        color: colors.textPrimary,
                      },
                    ]}
                    placeholder="₹ 40"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    value={newAmount}
                    onChangeText={setNewAmount}
                  />
                </View>

                {/* Category selector */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryScroll}
                >
                  {Object.values(getAllCategoriesMap(customCategories)).map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.catPill,
                          {
                            backgroundColor: isSelected ? cat.color : colors.surface,
                            borderColor: isSelected ? cat.color : colors.border,
                          },
                        ]}
                        onPress={() => setSelectedCategory(cat.id)}
                      >
                        <Ionicons
                          name={cat.icon as any}
                          size={12}
                          color={isSelected ? '#FFFFFF' : cat.color}
                        />
                        <Text
                          style={[
                            styles.catPillText,
                            {
                              color: isSelected ? '#FFFFFF' : colors.textPrimary,
                              fontWeight: isSelected ? '700' : '500',
                            },
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <TouchableOpacity
                  style={[styles.addBtn, { backgroundColor: colors.accent }]}
                  onPress={handleAddCustomChip}
                >
                  <Text style={styles.addBtnText}>Add to Speed Dial</Text>
                </TouchableOpacity>
              </View>

              {/* Preset Ideas */}
              <Text style={[styles.sectionTitle, { color: colors.textSecondary, marginTop: 14 }]}>
                POPULAR QUICK PRESETS (1-TAP TO ADD)
              </Text>

              <View style={styles.presetsRow}>
                {PRESET_IDEAS.map((preset, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => handleAddPreset(preset)}
                  >
                    <Ionicons name="add-circle" size={14} color={colors.accent} />
                    <Text style={[styles.presetText, { color: colors.textPrimary }]}>
                      {preset.label} ({settings.currencySymbol}{preset.amount})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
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
    maxHeight: '90%',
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
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  chipsGrid: {
    gap: 8,
    marginBottom: 16,
  },
  chipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chipIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipName: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipCost: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  trashBtn: {
    padding: 6,
  },
  formCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  formTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  inputFlex: {
    flex: 2,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  amountInput: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '700',
  },
  categoryScroll: {
    gap: 6,
    marginBottom: 12,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 11,
  },
  addBtn: {
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
