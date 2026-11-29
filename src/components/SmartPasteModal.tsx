import React, { useState, useEffect } from 'react';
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
import * as Clipboard from 'expo-clipboard';
import { THEME } from '../constants/theme';
import { Category, CategoryId, TransactionType, UserSettings } from '../types/expense';
import { parseIndianFinancialSms, ParsedSmsResult } from '../utils/smsParser';
import { getAllCategoriesMap } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface SmartPasteModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (
    amount: number,
    categoryId: CategoryId,
    note: string,
    merchant: string,
    type: TransactionType
  ) => void;
  onOpenScreenshotScan?: () => void;
  settings: UserSettings;
  customCategories?: Category[];
  theme?: 'dark' | 'light';
}

const SAMPLE_SMS = [
  {
    label: 'Chai ₹15 (Debit)',
    text: 'Dear UPI user, A/C X7890 debited by 15.00 on 14-Nov-26 to VPA rameshtea@okaxis (UPI Ref no 3485749382).',
  },
  {
    label: 'Received ₹500 (Credit)',
    text: 'A/C 1234 credited with Rs 500.00 on 14-Nov-26 by Rahul Sharma (UPI Ref 9876543210).',
  },
  {
    label: 'Swiggy Refund ₹140 (Credit)',
    text: 'Refund of Rs 140.00 from Swiggy credited to your bank account ending in 4321.',
  },
  {
    label: 'Auto ₹65 (Debit)',
    text: 'Paid Rs. 65.00 to AUTO RICKSHAW RIDER on PhonePe. Txn ID: T2611141209384.',
  },
];

export const SmartPasteModal: React.FC<SmartPasteModalProps> = ({
  visible,
  onClose,
  onConfirm,
  onOpenScreenshotScan,
  settings,
  customCategories = [],
  theme = 'dark',
}) => {
  const colors = THEME[theme];
  const [inputText, setInputText] = useState('');
  const [parsed, setParsed] = useState<ParsedSmsResult | null>(null);
  const [selectedCat, setSelectedCat] = useState<CategoryId>('food');
  const [txnType, setTxnType] = useState<TransactionType>('expense');
  const [customNote, setCustomNote] = useState('');

  const handleTextChange = (text: string) => {
    setInputText(text);
    if (text.trim().length > 5) {
      const result = parseIndianFinancialSms(text);
      setParsed(result);
      if (result) {
        setTxnType(result.type);
        if (result.suggestedCategory) {
          setSelectedCat(result.suggestedCategory);
        }
        if (result.merchant) {
          setCustomNote(result.merchant);
        }
      }
    } else {
      setParsed(null);
    }
  };

  const handleApplySample = (sample: string) => {
    handleTextChange(sample);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text && text.trim().length > 5) {
        handleTextChange(text);
      }
    } catch {}
  };

  useEffect(() => {
    if (visible && !inputText) {
      handlePasteFromClipboard();
    }
  }, [visible]);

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
      customNote.trim() || parsed.merchant || (txnType === 'income' ? 'Income' : 'UPI Payment'),
      parsed.merchant,
      txnType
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
              Paste any bank debit/credit SMS or UPI alert. HisabKitab auto-distinguishes Spent vs Received money.
            </Text>

            {/* Shortcut to Screenshot Scanner */}
            {onOpenScreenshotScan && (
              <TouchableOpacity
                style={[
                  styles.screenshotPromoBanner,
                  { backgroundColor: colors.accentLight, borderColor: colors.accent },
                ]}
                onPress={() => {
                  onClose();
                  onOpenScreenshotScan();
                }}
                activeOpacity={0.7}
              >
                <View style={styles.promoLeft}>
                  <Ionicons name="images-outline" size={18} color={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.promoTitle, { color: colors.accent }]}>
                      Have multiple spends to log?
                    </Text>
                    <Text style={[styles.promoSub, { color: colors.textPrimary }]}>
                      Scan a screenshot of GPay/PhonePe history to batch-add all spends in 1 tap.
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.accent} />
              </TouchableOpacity>
            )}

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
              placeholder="Paste SMS here... (e.g. 'A/C credited with Rs 500' or 'debited by Rs 40')"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={3}
              value={inputText}
              onChangeText={handleTextChange}
            />

            {/* Parsed Result Card */}
            {parsed && parsed.amount ? (
              <View
                style={[
                  styles.resultCard,
                  {
                    backgroundColor: txnType === 'income' ? colors.accentLight : colors.surfaceElevated,
                    borderColor: txnType === 'income' ? colors.accent : colors.border,
                  },
                ]}
              >
                {/* Type Switcher Pills */}
                <View style={styles.typeSwitcherRow}>
                  <TouchableOpacity
                    style={[
                      styles.typePill,
                      txnType === 'expense' && { backgroundColor: colors.warning },
                    ]}
                    onPress={() => setTxnType('expense')}
                  >
                    <Ionicons
                      name="arrow-up-circle"
                      size={14}
                      color={txnType === 'expense' ? '#FFFFFF' : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.typePillText,
                        { color: txnType === 'expense' ? '#FFFFFF' : colors.textMuted },
                      ]}
                    >
                      Expense (Spent)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.typePill,
                      txnType === 'income' && { backgroundColor: colors.safe },
                    ]}
                    onPress={() => setTxnType('income')}
                  >
                    <Ionicons
                      name="arrow-undo-circle"
                      size={14}
                      color={txnType === 'income' ? '#FFFFFF' : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.typePillText,
                        { color: txnType === 'income' ? '#FFFFFF' : colors.textMuted },
                      ]}
                    >
                      Refund / Offset
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.resultHeader}>
                  <Text style={[styles.detectedTypeLabel, { color: txnType === 'income' ? colors.safe : colors.warning }]}>
                    {txnType === 'income' ? '↓ Refund / Inflow Detected' : '↑ Expense / Spent'}
                  </Text>
                  <Text
                    style={[
                      styles.resultAmount,
                      { color: txnType === 'income' ? colors.safe : colors.textPrimary },
                    ]}
                  >
                    {txnType === 'income' ? '+' : '-'} {formatCurrency(parsed.amount, settings.currencySymbol)}
                  </Text>
                </View>

                <View style={styles.resultDetails}>
                  <Text style={[styles.merchantText, { color: colors.textPrimary }]}>
                    {txnType === 'income' ? 'From: ' : 'To: '}
                    <Text style={{ fontWeight: '700' }}>{parsed.merchant || 'UPI Transfer'}</Text>
                  </Text>
                </View>

                {/* Category selector */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryScroll}
                >
                  {Object.values(getAllCategoriesMap(customCategories)).map((cat) => {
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
            ) : null}

            {/* Confirm / Add Button */}
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                {
                  backgroundColor:
                    parsed && parsed.amount ? (txnType === 'income' ? colors.accent : colors.surfaceElevated) : colors.border,
                  borderColor: colors.border,
                  borderWidth: parsed && parsed.amount && txnType === 'expense' ? 1 : 0,
                },
              ]}
              disabled={!parsed || !parsed.amount}
              onPress={handleConfirm}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.confirmBtnText,
                  { color: parsed && parsed.amount && txnType === 'expense' ? colors.textPrimary : '#FFFFFF' },
                ]}
              >
                {parsed && parsed.amount
                  ? txnType === 'income'
                    ? `Confirm Credit +${settings.currencySymbol}${parsed.amount}`
                    : `Confirm Expense -${settings.currencySymbol}${parsed.amount}`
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
    marginBottom: 10,
    lineHeight: 18,
  },
  screenshotPromoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  promoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 6,
  },
  promoTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  promoSub: {
    fontSize: 10,
    marginTop: 2,
    lineHeight: 14,
  },
  sampleSection: {
    marginBottom: 10,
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
    height: 75,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  resultCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  typeSwitcherRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  typePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  detectedTypeLabel: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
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
  confirmBtn: {
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
