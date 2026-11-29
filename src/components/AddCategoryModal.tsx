import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { Category } from '../types/expense';

interface AddCategoryModalProps {
  visible: boolean;
  onClose: () => void;
  onSaveCategory: (category: Category) => void;
  enableHaptics?: boolean;
  theme?: 'dark' | 'light';
}

const CURATED_ICONS = [
  'home',
  'barbell',
  'paw',
  'book',
  'gift',
  'airplane',
  'sparkles',
  'briefcase',
  'shield-checkmark',
  'heart',
];

const CURATED_COLORS = [
  '#10B981', // Emerald
  '#6366F1', // Indigo
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#3B82F6', // Blue
  '#8B5CF6', // Purple
  '#14B8A6', // Teal
  '#EF4444', // Red
];

export const AddCategoryModal: React.FC<AddCategoryModalProps> = ({
  visible,
  onClose,
  onSaveCategory,
  enableHaptics = true,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState(CURATED_ICONS[0]);
  const [selectedColor, setSelectedColor] = useState(CURATED_COLORS[1]);

  const handleSave = () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      Alert.alert('Category Name', 'Please enter a short category name (at least 2 characters).');
      return;
    }

    if (enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    onSaveCategory({
      id: `custom-${slug || 'cat'}-${Date.now().toString(36)}`,
      name: trimmed,
      icon: selectedIcon,
      color: selectedColor,
    });

    setName('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              New Custom Category
            </Text>
            <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderLight,
                color: colors.textPrimary,
              },
            ]}
            placeholder="e.g. Rent, Gym, Temple, EMI, Pets..."
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
            maxLength={24}
            autoFocus
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            ICON
          </Text>
          <View style={styles.gridRow}>
            {CURATED_ICONS.map((icon) => {
              const active = selectedIcon === icon;
              return (
                <TouchableOpacity
                  key={icon}
                  style={[
                    styles.iconChip,
                    {
                      backgroundColor: active
                        ? selectedColor + '28'
                        : colors.surfaceElevated,
                      borderColor: active ? selectedColor : colors.borderLight,
                    },
                  ]}
                  onPress={() => setSelectedIcon(icon)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={icon as any}
                    size={18}
                    color={active ? selectedColor : colors.textSecondary}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            COLOR
          </Text>
          <View style={styles.gridRow}>
            {CURATED_COLORS.map((c) => {
              const active = selectedColor === c;
              return (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.colorDot,
                    {
                      backgroundColor: c,
                      borderWidth: active ? 3 : 0,
                      borderColor: '#FFFFFF',
                    },
                  ]}
                  onPress={() => setSelectedColor(c)}
                  activeOpacity={0.75}
                />
              );
            })}
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: selectedColor }]}
            onPress={handleSave}
            activeOpacity={0.85}
          >
            <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>Create Category</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconChip: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 4,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
