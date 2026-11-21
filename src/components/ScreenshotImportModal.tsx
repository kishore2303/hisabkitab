import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Image,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { CategoryId, Expense, TransactionType, UserSettings } from '../types/expense';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';
import { extractTextFromImage } from '../utils/ocrService';
import {
  ParsedHistoryItem,
  parseUpiHistoryText,
  SAMPLE_HISTORY_SCREENSHOTS,
} from '../utils/historyParser';

interface ScreenshotImportModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmBatch: (expenses: Expense[]) => void;
  settings: UserSettings;
  theme?: 'dark' | 'light';
}

export const ScreenshotImportModal: React.FC<ScreenshotImportModalProps> = ({
  visible,
  onClose,
  onConfirmBatch,
  settings,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Analyzing image...');
  const [parsedItems, setParsedItems] = useState<ParsedHistoryItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingMerchant, setEditingMerchant] = useState('');
  const [manualText, setManualText] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  // Reset state when closing or starting fresh
  const handleReset = () => {
    setImageUri(null);
    setLoading(false);
    setParsedItems([]);
    setEditingId(null);
    setShowManualInput(false);
    setManualText('');
  };

  const handleModalClose = () => {
    handleReset();
    onClose();
  };

  // Process raw text through our UPI history parser
  const processExtractedText = (text: string) => {
    const items = parseUpiHistoryText(text);
    setParsedItems(items);
    if (items.length === 0) {
      Alert.alert(
        'No Transactions Found',
        'Could not detect amounts (₹) or transactions in this image. Please ensure the screenshot clearly shows your UPI transaction list.'
      );
    }
  };

  // Launch photo library
  const handlePickImage = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Photo Permission Needed',
            'Please allow photo library access in phone settings to pick transaction history screenshots.'
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        base64: true,
        quality: 0.6,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setImageUri(asset.uri);
        await runOcrOnImage(asset.uri, asset.base64);
      }
    } catch (err: any) {
      console.warn('Image picker error', err);
      Alert.alert('Error', err?.message || 'Failed to select image');
    }
  };

  // Launch camera
  const handleTakePhoto = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Camera Permission Needed',
            'Please allow camera access in phone settings to snap a picture of transaction history.'
          );
          return;
        }
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: false,
        base64: true,
        quality: 0.6,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setImageUri(asset.uri);
        await runOcrOnImage(asset.uri, asset.base64);
      }
    } catch (err: any) {
      console.warn('Camera error', err);
      Alert.alert('Error', err?.message || 'Failed to launch camera');
    }
  };

  // Run OCR
  const runOcrOnImage = async (uri: string, base64?: string | null) => {
    setLoading(true);
    setLoadingMessage('Scanning screenshot & detecting spends...');

    try {
      const extractedText = await extractTextFromImage(uri, base64);
      setLoading(false);

      if (!extractedText || extractedText.trim().length === 0) {
        Alert.alert(
          'Empty Image Text',
          'No readable text could be recognized in this image. Please ensure amounts and vendor names are clearly visible.'
        );
        return;
      }

      processExtractedText(extractedText);
    } catch (error: any) {
      setLoading(false);
      Alert.alert(
        'Scan Notice',
        error?.message ||
          'Could not extract text. You can test immediately using the sample history buttons below or paste raw text.'
      );
    }
  };

  // Load sample test data
  const handleSelectSample = (sampleText: string) => {
    setImageUri(null);
    processExtractedText(sampleText);
  };

  // Toggle item selection
  const handleToggleItem = (id: string) => {
    if (settings.enableHaptics) {
      try {
        Haptics.selectionAsync();
      } catch {}
    }
    setParsedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  // Select / Deselect all
  const allSelected = parsedItems.length > 0 && parsedItems.every((i) => i.selected);
  const handleToggleAll = () => {
    const nextState = !allSelected;
    setParsedItems((prev) => prev.map((i) => ({ ...i, selected: nextState })));
  };

  // Change category of an item
  const handleChangeCategory = (id: string, newCat: CategoryId) => {
    setParsedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, categoryId: newCat } : item))
    );
  };

  // Edit merchant name
  const handleStartEdit = (item: ParsedHistoryItem) => {
    setEditingId(item.id);
    setEditingMerchant(item.merchant);
  };

  const handleSaveEdit = (id: string) => {
    setParsedItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, merchant: editingMerchant.trim() || item.merchant }
          : item
      )
    );
    setEditingId(null);
  };

  // Calculations
  const selectedItems = parsedItems.filter((i) => i.selected);
  const totalSelectedExpense = selectedItems
    .filter((i) => i.type === 'expense')
    .reduce((sum, i) => sum + i.amount, 0);
  const totalSelectedIncome = selectedItems
    .filter((i) => i.type === 'income')
    .reduce((sum, i) => sum + i.amount, 0);

  // Batch confirm
  const handleConfirmBatch = () => {
    if (selectedItems.length === 0) {
      Alert.alert('No Items Selected', 'Please select at least one transaction to log.');
      return;
    }

    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }

    const now = Date.now();
    const newExpenses: Expense[] = selectedItems.map((item, idx) => ({
      id: `exp-${now}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      type: item.type,
      amount: item.amount,
      categoryId: item.categoryId,
      merchant: item.merchant,
      note: item.dateText ? `${item.merchant} (${item.dateText})` : item.merchant,
      timestamp: now - idx * 60000, // Stagger timestamps slightly so list preserves order
      isMicroUpi: item.isMicroUpi,
    }));

    onConfirmBatch(newExpenses);
    handleModalClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleModalClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeContainer}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            {/* Header */}
            <View style={[styles.headerRow, { borderBottomColor: colors.borderLight }]}>
              <View style={styles.headerTitleWrap}>
                <View style={[styles.headerIconBox, { backgroundColor: colors.accentLight }]}>
                  <Ionicons name="images" size={18} color={colors.accent} />
                </View>
                <View>
                  <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                    Scan Transaction History
                  </Text>
                  <Text style={[styles.headerSub, { color: colors.textMuted }]}>
                    GPay • PhonePe • Paytm • Banking
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleModalClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Content Area */}
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {loading ? (
                /* Scanning Spinner State */
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={colors.accent} />
                  <Text style={[styles.loadingTitle, { color: colors.textPrimary }]}>
                    {loadingMessage}
                  </Text>
                  <Text style={[styles.loadingSub, { color: colors.textMuted }]}>
                    Detecting amounts, vendors & categories on-device
                  </Text>
                </View>
              ) : parsedItems.length === 0 ? (
                /* Empty / Pick Screen */
                <View style={styles.pickerSection}>
                  {/* Hero Prompt Card */}
                  <View
                    style={[
                      styles.heroBanner,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderLight,
                      },
                    ]}
                  >
                    <Ionicons name="scan-outline" size={32} color={colors.accent} />
                    <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
                      Batch-Import Daily Spends
                    </Text>
                    <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                      Upload a screenshot of your payment app's transaction history. HisabKitab
                      extracts every vendor and amount so you can log your whole day in 1 tap.
                    </Text>
                  </View>

                  {/* Pick Buttons */}
                  <View style={styles.buttonsRow}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: colors.accent }]}
                      onPress={handlePickImage}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="image-outline" size={20} color="#FFFFFF" />
                      <Text style={styles.actionBtnText}>Pick Screenshot</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.actionBtnSecondary,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderLight,
                        },
                      ]}
                      onPress={handleTakePhoto}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="camera-outline" size={20} color={colors.accent} />
                      <Text style={[styles.actionBtnSecondaryText, { color: colors.accent }]}>
                        Camera
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Sample Test Scenarios */}
                  <View style={styles.samplesSection}>
                    <View style={styles.sampleTitleRow}>
                      <Ionicons name="sparkles" size={14} color={colors.accent} />
                      <Text style={[styles.samplesHeader, { color: colors.textSecondary }]}>
                        OR TEST WITH SAMPLE SCREENSHOT DATA
                      </Text>
                    </View>

                    <View style={styles.samplePillsCol}>
                      {SAMPLE_HISTORY_SCREENSHOTS.map((sample) => (
                        <TouchableOpacity
                          key={sample.id}
                          style={[
                            styles.sampleCard,
                            {
                              backgroundColor: colors.surfaceElevated,
                              borderColor: colors.borderLight,
                            },
                          ]}
                          onPress={() => handleSelectSample(sample.text)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.sampleCardLeft}>
                            <Ionicons name="receipt-outline" size={18} color={colors.accent} />
                            <View>
                              <Text
                                style={[styles.sampleCardTitle, { color: colors.textPrimary }]}
                              >
                                {sample.title}
                              </Text>
                              <Text
                                style={[styles.sampleCardSub, { color: colors.textMuted }]}
                              >
                                {sample.description}
                              </Text>
                            </View>
                          </View>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={colors.textMuted}
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {/* Manual Paste Text Toggle */}
                  <TouchableOpacity
                    style={styles.manualToggle}
                    onPress={() => setShowManualInput(!showManualInput)}
                  >
                    <Ionicons
                      name={showManualInput ? 'chevron-up' : 'code-working-outline'}
                      size={14}
                      color={colors.textMuted}
                    />
                    <Text style={[styles.manualToggleText, { color: colors.textMuted }]}>
                      {showManualInput ? 'Hide manual text paste' : 'Paste raw screenshot text'}
                    </Text>
                  </TouchableOpacity>

                  {showManualInput && (
                    <View style={styles.manualBox}>
                      <TextInput
                        style={[
                          styles.manualTextInput,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.borderLight,
                            color: colors.textPrimary,
                          },
                        ]}
                        multiline
                        numberOfLines={4}
                        placeholder="Paste multi-line transaction history here..."
                        placeholderTextColor={colors.textMuted}
                        value={manualText}
                        onChangeText={setManualText}
                      />
                      <TouchableOpacity
                        style={[styles.parseManualBtn, { backgroundColor: colors.accent }]}
                        onPress={() => {
                          if (manualText.trim()) processExtractedText(manualText);
                        }}
                      >
                        <Text style={styles.parseManualBtnText}>Parse Text</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                /* Review Tape: Found Transactions List */
                <View style={styles.reviewSection}>
                  {/* Top Bar with Thumbnail & Count */}
                  <View style={styles.reviewHeaderRow}>
                    <View style={styles.reviewHeaderLeft}>
                      {imageUri ? (
                        <Image source={{ uri: imageUri }} style={styles.thumbnailImage} />
                      ) : (
                        <View
                          style={[
                            styles.thumbnailPlaceholder,
                            { backgroundColor: colors.accentLight },
                          ]}
                        >
                          <Ionicons name="receipt" size={18} color={colors.accent} />
                        </View>
                      )}
                      <View>
                        <Text style={[styles.foundCount, { color: colors.textPrimary }]}>
                          Found {parsedItems.length} Transactions
                        </Text>
                        <Text style={[styles.foundSub, { color: colors.textMuted }]}>
                          Tap any item to deselect or edit
                        </Text>
                      </View>
                    </View>

                    <View style={styles.reviewHeaderRight}>
                      <TouchableOpacity
                        style={[
                          styles.smallPillBtn,
                          { backgroundColor: colors.surfaceElevated },
                        ]}
                        onPress={handleToggleAll}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.smallPillText, { color: colors.accent }]}>
                          {allSelected ? 'Deselect All' : 'Select All'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.smallPillBtn,
                          { backgroundColor: colors.surfaceElevated },
                        ]}
                        onPress={handleReset}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="refresh" size={13} color={colors.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Transactions Checklist */}
                  <View style={styles.checklistCol}>
                    {parsedItems.map((item) => {
                      const isIncome = item.type === 'income';
                      const cat = CATEGORIES[item.categoryId] || CATEGORIES.other;
                      const isEditing = editingId === item.id;

                      return (
                        <View
                          key={item.id}
                          style={[
                            styles.reviewCard,
                            {
                              backgroundColor: item.selected
                                ? colors.surfaceElevated
                                : colors.surface,
                              borderColor: item.selected ? colors.accent : colors.borderLight,
                              opacity: item.selected ? 1 : 0.6,
                            },
                          ]}
                        >
                          {/* Row 1: Checkbox + Category Icon + Merchant & Amount */}
                          <View style={styles.cardMainRow}>
                            {/* Checkbox */}
                            <TouchableOpacity
                              onPress={() => handleToggleItem(item.id)}
                              style={styles.checkboxTouch}
                              activeOpacity={0.7}
                            >
                              <Ionicons
                                name={item.selected ? 'checkbox' : 'square-outline'}
                                size={22}
                                color={item.selected ? colors.accent : colors.textMuted}
                              />
                            </TouchableOpacity>

                            {/* Category Icon */}
                            <View
                              style={[
                                styles.catIconWrap,
                                {
                                  backgroundColor:
                                    (isIncome ? colors.safe : cat.color) + '22',
                                },
                              ]}
                            >
                              <Ionicons
                                name={(isIncome ? 'arrow-undo' : cat.icon) as any}
                                size={16}
                                color={isIncome ? colors.safe : cat.color}
                              />
                            </View>

                            {/* Title / Merchant */}
                            <View style={styles.cardCenter}>
                              {isEditing ? (
                                <View style={styles.editRow}>
                                  <TextInput
                                    style={[
                                      styles.editInput,
                                      {
                                        backgroundColor: colors.surface,
                                        borderColor: colors.accent,
                                        color: colors.textPrimary,
                                      },
                                    ]}
                                    value={editingMerchant}
                                    onChangeText={setEditingMerchant}
                                    autoFocus
                                    onBlur={() => handleSaveEdit(item.id)}
                                  />
                                  <TouchableOpacity
                                    onPress={() => handleSaveEdit(item.id)}
                                    style={[
                                      styles.editCheckBtn,
                                      { backgroundColor: colors.accent },
                                    ]}
                                  >
                                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                                  </TouchableOpacity>
                                </View>
                              ) : (
                                <TouchableOpacity
                                  onPress={() => handleStartEdit(item)}
                                  style={styles.merchantTouchable}
                                  activeOpacity={0.7}
                                >
                                  <Text
                                    style={[
                                      styles.cardMerchant,
                                      { color: colors.textPrimary },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {item.merchant}
                                  </Text>
                                  <Ionicons
                                    name="pencil-outline"
                                    size={12}
                                    color={colors.textMuted}
                                  />
                                </TouchableOpacity>
                              )}

                              <View style={styles.metaRow}>
                                {item.dateText && (
                                  <Text style={[styles.dateTag, { color: colors.textMuted }]}>
                                    {item.dateText} •{' '}
                                  </Text>
                                )}
                                <Text
                                  style={[
                                    styles.typeTag,
                                    { color: isIncome ? colors.safe : colors.textSecondary },
                                  ]}
                                >
                                  {isIncome ? 'Refund / Credit' : cat.name}
                                </Text>
                              </View>
                            </View>

                            {/* Amount */}
                            <View style={styles.amountWrap}>
                              <Text
                                style={[
                                  styles.cardAmount,
                                  {
                                    color: isIncome ? colors.safe : colors.textPrimary,
                                  },
                                ]}
                              >
                                {isIncome ? '+' : '-'}
                                {formatCurrency(item.amount, settings.currencySymbol)}
                              </Text>
                            </View>
                          </View>

                          {/* Row 2: Category Quick Switcher Pills */}
                          {!isIncome && (
                            <View style={styles.catPillsRow}>
                              {(['food', 'groceries', 'commute', 'bills', 'other'] as CategoryId[]).map(
                                (cId) => {
                                  const c = CATEGORIES[cId];
                                  const isCatActive = item.categoryId === cId;
                                  return (
                                    <TouchableOpacity
                                      key={cId}
                                      style={[
                                        styles.catPill,
                                        {
                                          backgroundColor: isCatActive
                                            ? c.color
                                            : colors.surface,
                                          borderColor: isCatActive
                                            ? c.color
                                            : colors.borderLight,
                                        },
                                      ]}
                                      onPress={() => handleChangeCategory(item.id, cId)}
                                      activeOpacity={0.7}
                                    >
                                      <Ionicons
                                        name={c.icon as any}
                                        size={10}
                                        color={isCatActive ? '#FFFFFF' : colors.textMuted}
                                      />
                                      <Text
                                        style={[
                                          styles.catPillText,
                                          {
                                            color: isCatActive
                                              ? '#FFFFFF'
                                              : colors.textSecondary,
                                            fontWeight: isCatActive ? '700' : '500',
                                          },
                                        ]}
                                      >
                                        {c.name.split(' ')[0]}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                }
                              )}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Sticky Bottom Action Bar */}
            {parsedItems.length > 0 && (
              <View
                style={[
                  styles.bottomBar,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderTopColor: colors.borderLight,
                  },
                ]}
              >
                <View>
                  <Text style={[styles.bottomBarTitle, { color: colors.textPrimary }]}>
                    {selectedItems.length} of {parsedItems.length} Selected
                  </Text>
                  <Text style={[styles.bottomBarTotal, { color: colors.accent }]}>
                    Total:{' '}
                    {formatCurrency(
                      Math.max(0, totalSelectedExpense - totalSelectedIncome),
                      settings.currencySymbol
                    )}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.batchConfirmBtn,
                    {
                      backgroundColor:
                        selectedItems.length > 0 ? colors.accent : colors.borderLight,
                    },
                  ]}
                  onPress={handleConfirmBatch}
                  disabled={selectedItems.length === 0}
                  activeOpacity={0.8}
                >
                  <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
                  <Text style={styles.batchConfirmBtnText}>
                    Log {selectedItems.length} Spends
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    maxHeight: '92%',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    maxHeight: '100%',
    display: 'flex',
    flexDirection: 'column',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    maxHeight: 520,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  loadingContainer: {
    paddingVertical: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
  },
  loadingSub: {
    fontSize: 12,
  },
  pickerSection: {
    gap: 16,
  },
  heroBanner: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    textAlign: 'center',
    gap: 8,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  heroSub: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  actionBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  samplesSection: {
    marginTop: 10,
    gap: 8,
  },
  sampleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  samplesHeader: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  samplePillsCol: {
    gap: 8,
  },
  sampleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  sampleCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sampleCardTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  sampleCardSub: {
    fontSize: 11,
    marginTop: 2,
  },
  manualToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    marginTop: 6,
  },
  manualToggleText: {
    fontSize: 12,
  },
  manualBox: {
    gap: 8,
  },
  manualTextInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 12,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  parseManualBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  parseManualBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  reviewSection: {
    gap: 12,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  reviewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumbnailImage: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  thumbnailPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foundCount: {
    fontSize: 14,
    fontWeight: '700',
  },
  foundSub: {
    fontSize: 11,
  },
  reviewHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallPillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  checklistCol: {
    gap: 10,
  },
  reviewCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
  },
  cardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkboxTouch: {
    padding: 2,
  },
  catIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCenter: {
    flex: 1,
  },
  merchantTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardMerchant: {
    fontSize: 13,
    fontWeight: '700',
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    flex: 1,
  },
  editCheckBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  dateTag: {
    fontSize: 10,
  },
  typeTag: {
    fontSize: 10,
    fontWeight: '600',
  },
  amountWrap: {
    alignItems: 'flex-end',
  },
  cardAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  catPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 10,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  bottomBarTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  bottomBarTotal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  batchConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  batchConfirmBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
