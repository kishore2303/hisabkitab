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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { CategoryId, UserSettings } from '../types/expense';
import { parseIndianFinancialSms, ParsedSmsResult } from '../utils/smsParser';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface SmartPasteModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (amount: number, categoryId: CategoryId, note: string, merchant: string) => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

const SAMPLE_SMS = [
  {
    label: 'Chai ₹15 (GPay)',
    text: 'Dear UPI user, A/C X7890 debited by 15.00 on 14-Nov-26 to VPA rameshtea@okaxis (UPI Ref no 3485749382).',
  },
  {
    label: 'Auto ₹65 (PhonePe)',
    text: 'Paid Rs. 65.00 to AUTO RICKSHAW RIDER on PhonePe. Txn ID: T2611141209384.',
  },
  {
    label: 'Blinkit ₹140 (HDFC)',
    text: 'HDFC Bank: Rs 140.00 debited from a/c **4321 on 14-11-26 to BLINKIT GROCERY. Bal: Rs 12430.00.',
  },
];

export const SmartPasteModal: React.FC<SmartPasteModalProps> = ({
  visible,
  onClose,
  onConfirm,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [inputText, setInputText] = useState('');
  const [parsed, setParsed] = useState<ParsedSmsResult | null>(null);
  const [selectedCat, setSelectedCat] = useState<CategoryId>('food');
  const [customNote, setCustomNote] = useState('');

  const handleTextChange = (text: string) => {
    setInputText(text);
    if (text.trim().length > 5) {
      const result = parseIndianFinancialSms(text);
      setParsed(result);
      if (result && result.suggestedCategory) {
        setSelectedCat(result.suggestedCategory);
      }
      if (result && result.merchant) {
        setCustomNote(result.merchant);
      }
    } else {
      setParsed(null);
    }
  };

  const handleApplySample = (sample: string) => {
    handleTextChange(sample);
  };

  const handleConfirm = () => {
    if (!parsed || !parsed.amount) return;

    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }

    onConfirm(
      parsed.amount,
      selectedCat,
      customNote.trim() || parsed.merchant || 'UPI Payment',
      parsed.merchant
    );

    // Reset
    setInputText('');
    setParsed(null);
    setCustomNote('');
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
                <Ionicons name="sparkles" size={18} color={colors.accent} />
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                  Smart UPI SMS Parser
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.description, { color: colors.textSecondary }]}>
              Paste any bank debit SMS or UPI notification. We extract the amount and merchant automatically.
            </Text>

            {/* Quick Sample Buttons */}
            <View style={styles.sampleSection}>
              <Text style={[styles.sampleLabel, { color: colors.textMuted }]}>
                Try a sample UPI SMS:
              </Text>
              <View style={styles.sampleRow}>
                {SAMPLE_SMS.map((sample, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.sampleChip,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                    onPress={() => handleApplySample(sample.text)}
                  >
                    <Text style={[styles.sampleText, { color: colors.accent }]}>
                      {sample.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Text Input */}
            <TextInput
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: parsed?.amount ? colors.accent : colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="Paste SMS here... (e.g. 'Rs 40 debited to Ramesh Chai...')"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              value={inputText}
              onChangeText={handleTextChange}
            />

            {/* Parsed Result Card */}
            {parsed && parsed.amount ? (
              <View
                style={[
                  styles.resultCard,
                  { backgroundColor: colors.accentLight, borderColor: colors.accent },
                ]}
              >
                <View style={styles.resultHeader}>
                  <View style={styles.badgeSuccess}>
                    <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
                    <Text style={[styles.badgeSuccessText, { color: colors.accent }]}>
                      Detected UPI Transaction
                    </Text>
                  </View>
                  <Text style={[styles.resultAmount, { color: colors.textPrimary }]}>
                    {formatCurrency(parsed.amount, settings.currencySymbol)}
                  </Text>
                </View>

                <View style={styles.resultDetails}>
                  <Text style={[styles.merchantText, { color: colors.textPrimary }]}>
                    To: <Text style={{ fontWeight: '700' }}>{parsed.merchant || 'UPI Merchant'}</Text>
                  </Text>
                </View>

                {/* Category selector */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryScroll}
                >
                  {Object.values(CATEGORIES).map((cat) => {
                    const isSelected = selectedCat === cat.id;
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
                        onPress={() => setSelectedCat(cat.id)}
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
              </View>
            ) : inputText.trim().length > 10 ? (
              <View
                style={[
                  styles.warningBox,
                  { backgroundColor: colors.warningLight, borderColor: colors.warning },
                ]}
              >
                <Ionicons name="alert-circle-outline" size={16} color={colors.warning} />
                <Text style={[styles.warningText, { color: colors.warning }]}>
                  Couldn't detect a clear debit amount in this text. Try another format.
                </Text>
              </View>
            ) : null}

            {/* Confirm / Add Button */}
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                {
                  backgroundColor:
                    parsed && parsed.amount ? colors.accent : colors.border,
                },
              ]}
              disabled={!parsed || !parsed.amount}
              onPress={handleConfirm}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmBtnText}>
                {parsed && parsed.amount
                  ? `Confirm & Log ${settings.currencySymbol}${parsed.amount}`
                  : 'Paste a valid SMS to log'}
              </Text>
            </TouchableOpacity>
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
    marginBottom: 6,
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
  description: {
    fontSize: 13,
    marginBottom: 12,
    lineHeight: 18,
  },
  sampleSection: {
    marginBottom: 12,
  },
  sampleLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
  },
  sampleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sampleChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  sampleText: {
    fontSize: 11,
    fontWeight: '600',
  },
  textArea: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    fontSize: 13,
    height: 90,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  resultCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  badgeSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeSuccessText: {
    fontSize: 12,
    fontWeight: '700',
  },
  resultAmount: {
    fontSize: 22,
    fontWeight: '900',
  },
  resultDetails: {
    marginBottom: 8,
  },
  merchantText: {
    fontSize: 13,
  },
  categoryScroll: {
    gap: 6,
    paddingTop: 4,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 11,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    marginBottom: 14,
  },
  warningText: {
    fontSize: 12,
    flex: 1,
  },
  confirmBtn: {
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
