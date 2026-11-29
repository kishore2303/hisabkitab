import React, { useEffect, useState } from 'react';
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
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { Category, CategoryId, Expense, TransactionType, UserSettings } from '../types/expense';
import { getAllCategoriesMap, getCategoryInfo } from '../constants/categories';
import {
  formatCurrency,
  parseDateTextToTimestamp,
  isRelativeDateText,
  formatShortDate,
  isSameDay,
} from '../utils/formatters';
import { extractTextFromImage } from '../utils/ocrService';
import {
  ParsedHistoryItem,
  parseUpiHistoryText,
  SAMPLE_HISTORY_SCREENSHOTS,
} from '../utils/historyParser';
import { extractTextFromPdf } from '../utils/pdfExtractor';
import {
  parseBankStatement,
  markDuplicatesAgainstExisting,
  StatementAnalysis,
  SAMPLE_STATEMENTS,
} from '../utils/statementParser';
import {
  areVendorsSimilar,
  findMatchingMerchantRule,
  MerchantRulesMap,
  normalizeVendorKey,
} from '../utils/merchantMatcher';

export interface IncomingSharePayload {
  uri?: string;
  fileName?: string;
  mimeType?: string;
  text?: string;
}

interface ScreenshotImportModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmBatch: (expenses: Expense[]) => void;
  existingExpenses?: Expense[];
  initialSharedFile?: IncomingSharePayload | null;
  onClearSharedFile?: () => void;
  settings: UserSettings;
  customCategories?: Category[];
  merchantRules?: MerchantRulesMap;
  onLearnMerchantRules?: (
    rulesToLearn: { vendorTexts: string[]; categoryId: CategoryId; merchantLabel?: string }[]
  ) => void;
  onOpenAddCategory?: () => void;
  theme?: 'dark' | 'light';
}

type ImportTab = 'pdf' | 'screenshot';
type FilterType = 'all' | 'expense' | 'income' | 'micro';

export const ScreenshotImportModal: React.FC<ScreenshotImportModalProps> = ({
  visible,
  onClose,
  onConfirmBatch,
  existingExpenses = [],
  initialSharedFile = null,
  onClearSharedFile,
  settings,
  customCategories = [],
  merchantRules = {},
  onLearnMerchantRules,
  onOpenAddCategory,
  theme = 'dark',
}) => {
  const colors = THEME[theme];

  const [activeTab, setActiveTab] = useState<ImportTab>('pdf');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Analyzing document...');
  const [parsedItems, setParsedItems] = useState<ParsedHistoryItem[]>([]);
  const [statementAnalysis, setStatementAnalysis] = useState<StatementAnalysis | null>(null);
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawDrawer, setShowRawDrawer] = useState(false);
  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(true);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [screenshotAnchorMs, setScreenshotAnchorMs] = useState<number>(() => Date.now());

  // In-place editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingMerchant, setEditingMerchant] = useState('');
  const [editingAmountId, setEditingAmountId] = useState<string | null>(null);
  const [editingAmountVal, setEditingAmountVal] = useState('');

  // Manual fallback state
  const [manualText, setManualText] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  // Extract screenshot capture date from EXIF or file metadata when available
  const extractImageCaptureTimestamp = (asset: any): number => {
    const exifDate: string | undefined =
      asset?.exif?.DateTimeOriginal || asset?.exif?.DateTime || asset?.exif?.DateTimeDigitized;
    if (exifDate && typeof exifDate === 'string') {
      // EXIF format: "YYYY:MM:DD HH:MM:SS"
      const m = exifDate.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
      if (m) {
        const parsed = new Date(
          parseInt(m[1], 10),
          parseInt(m[2], 10) - 1,
          parseInt(m[3], 10),
          parseInt(m[4], 10),
          parseInt(m[5], 10),
          parseInt(m[6], 10)
        ).getTime();
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    }
    const lastModified = asset?.file?.lastModified;
    if (typeof lastModified === 'number' && lastModified > 0) {
      return lastModified;
    }
    return Date.now();
  };

  // Reset state when closing or starting fresh
  const handleReset = () => {
    setImageUri(null);
    setDocumentName(null);
    setLoading(false);
    setParsedItems([]);
    setStatementAnalysis(null);
    setRawOcrText('');
    setShowRawDrawer(false);
    setEditingId(null);
    setEditingAmountId(null);
    setShowManualInput(false);
    setManualText('');
    setActiveFilter('all');
    setScreenshotAnchorMs(Date.now());
  };

  const handleModalClose = () => {
    handleReset();
    onClose();
  };

  const applySavedRules = (items: ParsedHistoryItem[]): ParsedHistoryItem[] => {
    if (!merchantRules || Object.keys(merchantRules).length === 0) return items;
    return items.map((item) => {
      const rule = findMatchingMerchantRule(item.merchant, merchantRules);
      if (!rule) return item;
      return {
        ...item,
        categoryId: rule.categoryId,
        merchant: rule.merchantLabel || item.merchant,
      };
    });
  };

  // Process raw text through UPI history parser (Screenshots)
  const processScreenshotText = (text: string) => {
    setRawOcrText(text);
    const rawItems = parseUpiHistoryText(text);
    const items = applySavedRules(markDuplicatesAgainstExisting(rawItems, existingExpenses));
    setParsedItems(items);
    setStatementAnalysis(null);

    if (items.length === 0) {
      setShowRawDrawer(true);
      Alert.alert(
        'No Transactions Detected',
        'Could not automatically detect spends in this screenshot. Review the raw text displayed below, edit if needed, or tap "+ Add Spend Manually".'
      );
    }
  };

  // Process raw text through Bank Statement parser (PDFs)
  const processStatementText = (text: string, title?: string) => {
    setRawOcrText(text);
    const analysis = parseBankStatement(text);
    setStatementAnalysis(analysis);

    if (analysis.transactions.length > 0) {
      const items = applySavedRules(
        markDuplicatesAgainstExisting(analysis.transactions, existingExpenses)
      );
      setParsedItems(items);
    } else {
      // Fallback to UPI history parser
      const fallbackItems = applySavedRules(
        markDuplicatesAgainstExisting(parseUpiHistoryText(text), existingExpenses)
      );
      setParsedItems(fallbackItems);
      if (fallbackItems.length === 0) {
        setShowRawDrawer(true);
        Alert.alert(
          'No Statement Transactions Found',
          'Could not find tabular transactions in this statement. You can review the raw text below or try our sample statements.'
        );
      }
    }
  };

  // Process a picked or OS-shared PDF / CSV / Text document
  const processDocumentAsset = async (
    uri: any,
    name: string,
    mimeType?: string,
    base64?: string | null
  ) => {
    setActiveTab('pdf');
    setDocumentName(name);
    setLoading(true);
    setLoadingMessage(`Reading ${name} & analyzing cash flow...`);

    try {
      let rawText = '';
      if (
        name.toLowerCase().endsWith('.csv') ||
        name.toLowerCase().endsWith('.txt') ||
        mimeType?.includes('text')
      ) {
        const res = await fetch(uri);
        rawText = await res.text();
      } else {
        rawText = await extractTextFromPdf(uri, base64);
      }

      setLoading(false);

      if (!rawText || rawText.trim().length === 0) {
        Alert.alert(
          'Empty Statement',
          'No readable text could be found. If this PDF is password-protected, please remove the password or paste the text directly.'
        );
        return;
      }

      processStatementText(rawText, name);
    } catch (extractErr: any) {
      setLoading(false);
      Alert.alert(
        'Statement Notice',
        extractErr?.message ||
          'Could not extract text from this PDF. Try pasting the text directly or test with our sample statements below!'
      );
    }
  };

  // Auto-process files or text shared directly from Android/iOS Share Sheet
  useEffect(() => {
    if (!visible || !initialSharedFile) return;

    const { uri, fileName, mimeType, text } = initialSharedFile;
    onClearSharedFile?.();

    if (uri) {
      const lowerName = (fileName || uri).toLowerCase();
      const isImage =
        mimeType?.startsWith('image/') ||
        /\.(png|jpe?g|webp|heic)$/i.test(lowerName);

      if (isImage) {
        setActiveTab('screenshot');
        setImageUri(uri);
        setDocumentName(null);
        runOcrOnImage(uri);
      } else {
        processDocumentAsset(uri, fileName || 'Shared Statement.pdf', mimeType);
      }
    } else if (text && text.trim()) {
      setActiveTab('pdf');
      setDocumentName('Shared Text');
      processStatementText(text, 'Shared Text');
    }
  }, [visible, initialSharedFile]);

  // Pick PDF / Document
  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/csv', 'text/plain'],
        copyToCacheDirectory: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const fileTarget = (asset as any).file || asset.uri;
        await processDocumentAsset(
          fileTarget,
          asset.name,
          asset.mimeType,
          (asset as any).base64
        );
      }
    } catch (err: any) {
      setLoading(false);
      console.warn('Document picker error', err);
      Alert.alert('Notice', err?.message || 'Could not pick document');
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
        exif: true,
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setScreenshotAnchorMs(extractImageCaptureTimestamp(asset));
        setImageUri(asset.uri);
        setDocumentName(null);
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
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setImageUri(asset.uri);
        setDocumentName(null);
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
          'No readable text could be recognized. Please ensure the screenshot clearly displays vendor names and amounts.'
        );
        return;
      }

      processScreenshotText(extractedText);
    } catch (error: any) {
      setLoading(false);
      Alert.alert(
        'Scan Notice',
        error?.message ||
          'Could not extract text. You can test immediately using the sample history buttons below or paste raw text.'
      );
    }
  };

  // Select sample screenshot
  const handleSelectSampleScreenshot = (sampleText: string) => {
    setImageUri(null);
    setDocumentName(null);
    processScreenshotText(sampleText);
  };

  // Select sample bank statement
  const handleSelectSampleStatement = (sampleText: string, title: string) => {
    setImageUri(null);
    setDocumentName(title);
    processStatementText(sampleText, title);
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

  // Delete unwanted item
  const handleDeleteItem = (id: string) => {
    if (settings.enableHaptics) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
    setParsedItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Add missed item manually
  const handleAddNewItem = () => {
    const newItem: ParsedHistoryItem = {
      id: `manual-item-${Date.now()}`,
      merchant: 'New Spend',
      amount: 50,
      type: 'expense',
      categoryId: 'food',
      isMicroUpi: true,
      selected: true,
    };
    setParsedItems((prev) => [newItem, ...prev]);
    setEditingId(newItem.id);
    setEditingMerchant(newItem.merchant);
  };

  // Change category of an item (and sync similar vendors in the same batch)
  const handleChangeCategory = (id: string, newCat: CategoryId) => {
    setParsedItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (!target) return prev;
      return prev.map((item) => {
        if (item.id === id) return { ...item, categoryId: newCat };
        if (item.type === target.type && areVendorsSimilar(target.merchant, item.merchant)) {
          return { ...item, categoryId: newCat };
        }
        return item;
      });
    });
  };

  // Edit merchant name (and sync exact normalized vendor in the same batch)
  const handleStartEditMerchant = (item: ParsedHistoryItem) => {
    setEditingId(item.id);
    setEditingMerchant(item.merchant);
  };

  const handleSaveEditMerchant = (id: string) => {
    const nextName = editingMerchant.trim();
    if (nextName) {
      setParsedItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (!target) return prev;
        const oldKey = normalizeVendorKey(target.merchant);
        return prev.map((item) => {
          if (item.id === id) return { ...item, merchant: nextName };
          if (
            oldKey &&
            item.type === target.type &&
            normalizeVendorKey(item.merchant) === oldKey
          ) {
            return { ...item, merchant: nextName };
          }
          return item;
        });
      });
    }
    setEditingId(null);
  };

  // Edit amount
  const handleStartEditAmount = (item: ParsedHistoryItem) => {
    setEditingAmountId(item.id);
    setEditingAmountVal(String(item.amount));
  };

  const handleSaveEditAmount = (id: string) => {
    const parsed = parseFloat(editingAmountVal);
    if (!isNaN(parsed) && parsed > 0) {
      setParsedItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, amount: parsed, isMicroUpi: item.type === 'expense' && parsed <= 100 }
            : item
        )
      );
    }
    setEditingAmountId(null);
  };

  // Filter items for display
  const displayedItems = parsedItems.filter((i) => {
    if (activeFilter === 'expense') return i.type === 'expense';
    if (activeFilter === 'income') return i.type === 'income';
    if (activeFilter === 'micro') return i.type === 'expense' && i.isMicroUpi;
    return true;
  });

  // Calculations for selected items
  const selectedItems = parsedItems.filter((i) => i.selected);
  const totalSelectedExpense = selectedItems
    .filter((i) => i.type === 'expense')
    .reduce((sum, i) => sum + i.amount, 0);
  const selectedExpenseCount = selectedItems.filter((i) => i.type === 'expense').length;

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
      timestamp: parseDateTextToTimestamp(
        item.dateText,
        now - idx * 60000,
        screenshotAnchorMs
      ),
      isMicroUpi: item.isMicroUpi,
    }));

    if (onLearnMerchantRules) {
      const rulesToLearn = selectedItems
        .filter((item) => item.merchant && item.categoryId !== 'other')
        .map((item) => ({
          vendorTexts: [item.merchant],
          categoryId: item.categoryId,
          merchantLabel: item.merchant,
        }));
      if (rulesToLearn.length > 0) {
        onLearnMerchantRules(rulesToLearn);
      }
    }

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
                  <Ionicons name="document-text-outline" size={18} color={colors.accent} />
                </View>
                <View>
                  <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                    Smart Import & Analysis
                  </Text>
                  <Text style={[styles.headerSub, { color: colors.textMuted }]}>
                    PDF Statements • UPI Screenshots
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

            {/* Segmented Top Tab (Only when no items loaded yet) */}
            {parsedItems.length === 0 && (
              <View
                style={[
                  styles.tabSegmentContainer,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderLight,
                  },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.tabSegmentBtn,
                    activeTab === 'pdf' && [
                      styles.tabSegmentBtnActive,
                      { backgroundColor: colors.accent },
                    ],
                  ]}
                  onPress={() => {
                    setActiveTab('pdf');
                    if (settings.enableHaptics) {
                      try {
                        Haptics.selectionAsync();
                      } catch {}
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={15}
                    color={activeTab === 'pdf' ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.tabSegmentText,
                      { color: activeTab === 'pdf' ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    PDF Statement
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tabSegmentBtn,
                    activeTab === 'screenshot' && [
                      styles.tabSegmentBtnActive,
                      { backgroundColor: colors.accent },
                    ],
                  ]}
                  onPress={() => {
                    setActiveTab('screenshot');
                    if (settings.enableHaptics) {
                      try {
                        Haptics.selectionAsync();
                      } catch {}
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="images-outline"
                    size={15}
                    color={activeTab === 'screenshot' ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.tabSegmentText,
                      { color: activeTab === 'screenshot' ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    UPI Screenshot
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Content Area */}
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {loading ? (
                /* Loading Spinner State */
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={colors.accent} />
                  <Text style={[styles.loadingTitle, { color: colors.textPrimary }]}>
                    {loadingMessage}
                  </Text>
                  <Text style={[styles.loadingSub, { color: colors.textMuted }]}>
                    Categorizing spends & computing cash flow metrics
                  </Text>
                </View>
              ) : parsedItems.length === 0 ? (
                /* Empty / Picker Screen */
                activeTab === 'pdf' ? (
                  /* PDF STATEMENT TAB */
                  <View style={styles.pickerSection}>
                    <View
                      style={[
                        styles.heroBanner,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderLight,
                        },
                      ]}
                    >
                      <View
                        style={[styles.heroIconCircle, { backgroundColor: colors.accentLight }]}
                      >
                        <Ionicons name="document-text" size={28} color={colors.accent} />
                      </View>
                      <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
                        Import & Analyse Statement
                      </Text>
                      <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                        Upload a PDF from HDFC, SBI, ICICI, Axis, or your Credit Card.
                        HisabKitab breaks down your cash flow and extracts all spends for 1-tap tracking.
                      </Text>
                    </View>

                    {/* PDF Actions */}
                    <View style={styles.buttonsRow}>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.accent }]}
                        onPress={handlePickDocument}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="cloud-upload-outline" size={19} color="#FFFFFF" />
                        <Text style={styles.actionBtnText}>Upload Statement PDF</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Sample Bank Statements */}
                    <View style={styles.samplesSection}>
                      <View style={styles.sampleTitleRow}>
                        <Ionicons name="sparkles" size={14} color={colors.accent} />
                        <Text style={[styles.samplesHeader, { color: colors.textSecondary }]}>
                          OR TEST WITH REALISTIC SAMPLE STATEMENTS
                        </Text>
                      </View>

                      <View style={styles.samplePillsCol}>
                        {SAMPLE_STATEMENTS.map((sample) => (
                          <TouchableOpacity
                            key={sample.id}
                            style={[
                              styles.sampleCard,
                              {
                                backgroundColor: colors.surfaceElevated,
                                borderColor: colors.borderLight,
                              },
                            ]}
                            onPress={() =>
                              handleSelectSampleStatement(sample.text, sample.title)
                            }
                            activeOpacity={0.7}
                          >
                            <View style={styles.sampleCardLeft}>
                              <Ionicons
                                name="business-outline"
                                size={18}
                                color={colors.accent}
                              />
                              <View>
                                <Text
                                  style={[
                                    styles.sampleCardTitle,
                                    { color: colors.textPrimary },
                                  ]}
                                >
                                  {sample.title}
                                </Text>
                                <Text
                                  style={[
                                    styles.sampleCardSub,
                                    { color: colors.textMuted },
                                  ]}
                                >
                                  {sample.subtitle}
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

                    {/* Paste Statement Text Toggle */}
                    <TouchableOpacity
                      style={styles.manualToggle}
                      onPress={() => setShowManualInput(!showManualInput)}
                    >
                      <Ionicons
                        name={showManualInput ? 'chevron-up' : 'clipboard-outline'}
                        size={14}
                        color={colors.textMuted}
                      />
                      <Text style={[styles.manualToggleText, { color: colors.textMuted }]}>
                        {showManualInput ? 'Hide text paste' : 'Paste statement text directly'}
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
                          numberOfLines={5}
                          placeholder="Paste tabular transaction rows or statement copy here..."
                          placeholderTextColor={colors.textMuted}
                          value={manualText}
                          onChangeText={setManualText}
                        />
                        <TouchableOpacity
                          style={[styles.parseManualBtn, { backgroundColor: colors.accent }]}
                          onPress={() => {
                            if (manualText.trim()) {
                              processStatementText(manualText, 'Pasted Statement');
                            }
                          }}
                        >
                          <Text style={styles.parseManualBtnText}>Analyse Statement</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ) : (
                  /* SCREENSHOT TAB */
                  <View style={styles.pickerSection}>
                    <View
                      style={[
                        styles.heroBanner,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderLight,
                        },
                      ]}
                    >
                      <View
                        style={[styles.heroIconCircle, { backgroundColor: colors.accentLight }]}
                      >
                        <Ionicons name="scan-outline" size={28} color={colors.accent} />
                      </View>
                      <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
                        Batch-Import Daily Spends
                      </Text>
                      <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                        Upload a screenshot of your GPay, PhonePe, or Paytm transaction history.
                        HisabKitab detects vendors and amounts so you can log your whole day in 1 tap.
                      </Text>
                    </View>

                    {/* Screenshot Pick Buttons */}
                    <View style={styles.buttonsRow}>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.accent }]}
                        onPress={handlePickImage}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="image-outline" size={19} color="#FFFFFF" />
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
                        <Ionicons name="camera-outline" size={19} color={colors.accent} />
                        <Text
                          style={[styles.actionBtnSecondaryText, { color: colors.accent }]}
                        >
                          Camera
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Raw Text Inspector */}
                    {rawOcrText ? (
                      <View
                        style={[
                          styles.rawInspectCard,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.accent,
                          },
                        ]}
                      >
                        <View style={styles.rawInspectHeader}>
                          <Ionicons
                            name="document-text-outline"
                            size={16}
                            color={colors.accent}
                          />
                          <Text
                            style={[styles.rawInspectTitle, { color: colors.textPrimary }]}
                          >
                            Raw Text Extracted from Screenshot
                          </Text>
                        </View>
                        <Text style={[styles.rawInspectSub, { color: colors.textMuted }]}>
                          Review what was read from your image below, fix any typo, or add a spend:
                        </Text>
                        <TextInput
                          style={[
                            styles.rawTextInput,
                            {
                              backgroundColor: colors.surface,
                              color: colors.textPrimary,
                              borderColor: colors.borderLight,
                            },
                          ]}
                          multiline
                          numberOfLines={5}
                          value={rawOcrText}
                          onChangeText={setRawOcrText}
                        />
                        <View style={styles.rawActionRow}>
                          <TouchableOpacity
                            style={[
                              styles.reparseBtn,
                              { backgroundColor: colors.accent, flex: 1 },
                            ]}
                            onPress={() => processScreenshotText(rawOcrText)}
                          >
                            <Text style={styles.reparseBtnText}>Re-scan Text</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.manualAddBtn,
                              {
                                backgroundColor: colors.surface,
                                borderColor: colors.borderLight,
                              },
                            ]}
                            onPress={handleAddNewItem}
                          >
                            <Text
                              style={[styles.manualAddBtnText, { color: colors.accent }]}
                            >
                              + Add Manually
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}

                    {/* Sample Screenshot Scenarios */}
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
                            onPress={() => handleSelectSampleScreenshot(sample.text)}
                            activeOpacity={0.7}
                          >
                            <View style={styles.sampleCardLeft}>
                              <Ionicons
                                name="receipt-outline"
                                size={18}
                                color={colors.accent}
                              />
                              <View>
                                <Text
                                  style={[
                                    styles.sampleCardTitle,
                                    { color: colors.textPrimary },
                                  ]}
                                >
                                  {sample.title}
                                </Text>
                                <Text
                                  style={[
                                    styles.sampleCardSub,
                                    { color: colors.textMuted },
                                  ]}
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
                  </View>
                )
              ) : (
                /* REVIEW TAPE & STATEMENT ANALYSIS */
                <View style={styles.reviewSection}>
                  {/* Executive Statement Analysis Card */}
                  {statementAnalysis && (
                    <View
                      style={[
                        styles.analysisCard,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderLight,
                        },
                      ]}
                    >
                      {/* Analysis Header */}
                      <TouchableOpacity
                        style={styles.analysisHeaderRow}
                        onPress={() => setIsAnalysisExpanded(!isAnalysisExpanded)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.analysisHeaderLeft}>
                          <View
                            style={[
                              styles.bankBadge,
                              { backgroundColor: colors.accentLight },
                            ]}
                          >
                            <Ionicons
                              name="business"
                              size={14}
                              color={colors.accent}
                            />
                          </View>
                          <View>
                            <Text
                              style={[
                                styles.analysisBankTitle,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {statementAnalysis.bankName}
                            </Text>
                            {statementAnalysis.statementPeriod && (
                              <Text
                                style={[styles.analysisPeriod, { color: colors.textMuted }]}
                              >
                                {statementAnalysis.statementPeriod}
                              </Text>
                            )}
                          </View>
                        </View>

                        <Ionicons
                          name={isAnalysisExpanded ? 'chevron-up' : 'chevron-down'}
                          size={18}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>

                      {isAnalysisExpanded && (
                        <View style={styles.analysisBody}>
                          {/* 4-Stat Metric Grid */}
                          <View style={styles.metricsGrid}>
                            {/* Total Debits (Spends) */}
                            <View
                              style={[
                                styles.metricBox,
                                {
                                  backgroundColor: colors.surface,
                                  borderColor: colors.borderLight,
                                },
                              ]}
                            >
                              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                                Total Spends
                              </Text>
                              <Text style={[styles.metricValue, { color: colors.danger }]}>
                                {formatCurrency(
                                  statementAnalysis.totalDebits,
                                  settings.currencySymbol
                                )}
                              </Text>
                              <Text style={[styles.metricSub, { color: colors.textMuted }]}>
                                {statementAnalysis.debitCount} debits
                              </Text>
                            </View>

                            {/* Total Credits (Inflow) */}
                            <View
                              style={[
                                styles.metricBox,
                                {
                                  backgroundColor: colors.surface,
                                  borderColor: colors.borderLight,
                                },
                              ]}
                            >
                              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                                Total Inflow
                              </Text>
                              <Text style={[styles.metricValue, { color: colors.safe }]}>
                                +{formatCurrency(
                                  statementAnalysis.totalCredits,
                                  settings.currencySymbol
                                )}
                              </Text>
                              <Text style={[styles.metricSub, { color: colors.textMuted }]}>
                                {statementAnalysis.creditCount} deposits
                              </Text>
                            </View>

                            {/* Net Cashflow */}
                            <View
                              style={[
                                styles.metricBox,
                                {
                                  backgroundColor: colors.surface,
                                  borderColor: colors.borderLight,
                                },
                              ]}
                            >
                              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                                Net Flow
                              </Text>
                              <Text
                                style={[
                                  styles.metricValue,
                                  {
                                    color:
                                      statementAnalysis.netCashflow >= 0
                                        ? colors.safe
                                        : colors.danger,
                                  },
                                ]}
                              >
                                {statementAnalysis.netCashflow >= 0 ? '+' : ''}
                                {formatCurrency(
                                  statementAnalysis.netCashflow,
                                  settings.currencySymbol
                                )}
                              </Text>
                              <Text style={[styles.metricSub, { color: colors.textMuted }]}>
                                {statementAnalysis.netCashflow >= 0 ? 'Surplus' : 'Deficit'}
                              </Text>
                            </View>

                            {/* Micro-UPI Spends */}
                            <View
                              style={[
                                styles.metricBox,
                                {
                                  backgroundColor: colors.surface,
                                  borderColor: colors.borderLight,
                                },
                              ]}
                            >
                              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                                Micro-UPI (≤100)
                              </Text>
                              <Text style={[styles.metricValue, { color: colors.warning }]}>
                                {statementAnalysis.microUpiCount} Spends
                              </Text>
                              <Text style={[styles.metricSub, { color: colors.textMuted }]}>
                                Daily tap & go
                              </Text>
                            </View>
                          </View>

                          {/* Visual Category Breakdown Bar */}
                          {statementAnalysis.categoryBreakdown.length > 0 && (
                            <View style={styles.breakdownSection}>
                              <Text
                                style={[
                                  styles.breakdownTitle,
                                  { color: colors.textSecondary },
                                ]}
                              >
                                SPENDING BREAKDOWN
                              </Text>

                              {/* Segmented Color Bar */}
                              <View style={styles.progressBar}>
                                {statementAnalysis.categoryBreakdown.map((catStat) => {
                                  const cat = getCategoryInfo(catStat.categoryId, customCategories);
                                  return (
                                    <View
                                      key={catStat.categoryId}
                                      style={{
                                        flex: catStat.percentage,
                                        backgroundColor: cat.color,
                                        height: 8,
                                      }}
                                    />
                                  );
                                })}
                              </View>

                              {/* Category Pills Row */}
                              <View style={styles.categoryPillsWrap}>
                                {statementAnalysis.categoryBreakdown.map((catStat) => {
                                  const cat = getCategoryInfo(catStat.categoryId, customCategories);
                                  return (
                                    <View
                                      key={catStat.categoryId}
                                      style={[
                                        styles.catSummaryBadge,
                                        {
                                          backgroundColor: cat.color + '15',
                                          borderColor: cat.color + '44',
                                        },
                                      ]}
                                    >
                                      <View
                                        style={[
                                          styles.catDot,
                                          { backgroundColor: cat.color },
                                        ]}
                                      />
                                      <Text
                                        style={[
                                          styles.catSummaryName,
                                          { color: colors.textPrimary },
                                        ]}
                                      >
                                        {cat.name}
                                      </Text>
                                      <Text
                                        style={[
                                          styles.catSummaryVal,
                                          { color: colors.textSecondary },
                                        ]}
                                      >
                                        {catStat.percentage}% (
                                        {formatCurrency(
                                          catStat.total,
                                          settings.currencySymbol
                                        )}
                                        )
                                      </Text>
                                    </View>
                                  );
                                })}
                              </View>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  )}

                  {/* Top Bar with Count & Selection */}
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
                          <Ionicons
                            name={statementAnalysis ? 'document-text' : 'receipt'}
                            size={18}
                            color={colors.accent}
                          />
                        </View>
                      )}
                      <View>
                        <Text style={[styles.foundCount, { color: colors.textPrimary }]}>
                          {documentName ? documentName : `Found ${parsedItems.length} Transactions`}
                        </Text>
                        <Text style={[styles.foundSub, { color: colors.textMuted }]}>
                          Tap merchant or amount to edit • 🗑️ to delete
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

                  {/* Screenshot Date Anchor (shown when screenshot uses relative dates like "1 day ago") */}
                  {!statementAnalysis &&
                    parsedItems.some((i) => isRelativeDateText(i.dateText)) && (
                      <View
                        style={[
                          styles.anchorDateBar,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.borderLight,
                          },
                        ]}
                      >
                        <View style={styles.anchorDateLeft}>
                          <Ionicons
                            name="calendar-outline"
                            size={14}
                            color={colors.accent}
                          />
                          <View>
                            <Text
                              style={[
                                styles.anchorDateLabel,
                                { color: colors.textPrimary },
                              ]}
                            >
                              Screenshot Taken:{' '}
                              <Text style={{ color: colors.accent }}>
                                {isSameDay(screenshotAnchorMs, Date.now())
                                  ? `Today (${formatShortDate(screenshotAnchorMs)})`
                                  : formatShortDate(screenshotAnchorMs)}
                              </Text>
                            </Text>
                            <Text
                              style={[styles.anchorDateSub, { color: colors.textMuted }]}
                            >
                              Adjust if this is an older screenshot
                            </Text>
                          </View>
                        </View>

                        <View style={styles.anchorDateBtns}>
                          <TouchableOpacity
                            style={[
                              styles.anchorStepBtn,
                              { backgroundColor: colors.surface },
                            ]}
                            onPress={() =>
                              setScreenshotAnchorMs((ms) => ms - 86_400_000)
                            }
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.anchorStepText,
                                { color: colors.textPrimary },
                              ]}
                            >
                              -1d
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[
                              styles.anchorStepBtn,
                              { backgroundColor: colors.surface },
                            ]}
                            onPress={() =>
                              setScreenshotAnchorMs((ms) =>
                                Math.min(Date.now(), ms + 86_400_000)
                              )
                            }
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.anchorStepText,
                                { color: colors.textPrimary },
                              ]}
                            >
                              +1d
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                  {/* Filter Pills: All / Spends Only / Inflow / Micro-UPI */}
                  <View style={styles.filterPillsRow}>
                    <TouchableOpacity
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor:
                            activeFilter === 'all' ? colors.accent : colors.surfaceElevated,
                        },
                      ]}
                      onPress={() => setActiveFilter('all')}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          {
                            color:
                              activeFilter === 'all' ? '#FFFFFF' : colors.textSecondary,
                          },
                        ]}
                      >
                        All ({parsedItems.length})
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor:
                            activeFilter === 'expense'
                              ? colors.danger
                              : colors.surfaceElevated,
                        },
                      ]}
                      onPress={() => setActiveFilter('expense')}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          {
                            color:
                              activeFilter === 'expense'
                                ? '#FFFFFF'
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        Spends Only ({parsedItems.filter((i) => i.type === 'expense').length})
                      </Text>
                    </TouchableOpacity>

                    {parsedItems.some((i) => i.type === 'income') && (
                      <TouchableOpacity
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor:
                              activeFilter === 'income'
                                ? colors.safe
                                : colors.surfaceElevated,
                          },
                        ]}
                        onPress={() => setActiveFilter('income')}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            {
                              color:
                                activeFilter === 'income'
                                  ? '#FFFFFF'
                                  : colors.textSecondary,
                            },
                          ]}
                        >
                          Inflow ({parsedItems.filter((i) => i.type === 'income').length})
                        </Text>
                      </TouchableOpacity>
                    )}

                    {parsedItems.some((i) => i.isMicroUpi) && (
                      <TouchableOpacity
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor:
                              activeFilter === 'micro'
                                ? colors.warning
                                : colors.surfaceElevated,
                          },
                        ]}
                        onPress={() => setActiveFilter('micro')}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            {
                              color:
                                activeFilter === 'micro'
                                  ? '#FFFFFF'
                                  : colors.textSecondary,
                            },
                          ]}
                        >
                          Micro-UPI (
                          {parsedItems.filter((i) => i.isMicroUpi && i.type === 'expense').length}
                          )
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Transactions Checklist */}
                  <View style={styles.checklistCol}>
                    {displayedItems.map((item) => {
                      const isIncome = item.type === 'income';
                      const cat = getCategoryInfo(item.categoryId, customCategories);
                      const isEditingMerchant = editingId === item.id;
                      const isEditingAmount = editingAmountId === item.id;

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
                          {/* Main Row */}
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
                              {isEditingMerchant ? (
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
                                    onBlur={() => handleSaveEditMerchant(item.id)}
                                  />
                                  <TouchableOpacity
                                    onPress={() => handleSaveEditMerchant(item.id)}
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
                                  onPress={() => handleStartEditMerchant(item)}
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
                                    size={11}
                                    color={colors.textMuted}
                                  />
                                </TouchableOpacity>
                              )}

                              <View style={styles.metaRow}>
                                {item.dateText && (
                                  <Text style={[styles.dateTag, { color: colors.textMuted }]}>
                                    {isRelativeDateText(item.dateText)
                                      ? `${item.dateText} (${formatShortDate(
                                          parseDateTextToTimestamp(
                                            item.dateText,
                                            Date.now(),
                                            screenshotAnchorMs
                                          )
                                        )})`
                                      : item.dateText}{' '}
                                    •{' '}
                                  </Text>
                                )}
                                <Text
                                  style={[
                                    styles.typeTag,
                                    {
                                      color: isIncome
                                        ? colors.safe
                                        : colors.textSecondary,
                                    },
                                  ]}
                                >
                                  {isIncome ? 'Inflow / Deposit' : cat.name}
                                </Text>
                                {item.isMicroUpi && item.type === 'expense' && !item.skipReason && (
                                  <Text
                                    style={[
                                      styles.microTag,
                                      { color: colors.warning },
                                    ]}
                                  >
                                    {' '}
                                    • Micro-UPI
                                  </Text>
                                )}
                                {item.skipReason && (
                                  <Text
                                    style={[
                                      styles.microTag,
                                      {
                                        color:
                                          item.skipReason === 'duplicate'
                                            ? colors.textMuted
                                            : colors.warning,
                                      },
                                    ]}
                                  >
                                    {' '}
                                    •{' '}
                                    {item.skipReason === 'duplicate'
                                      ? 'Already Logged'
                                      : item.skipReason === 'wallet_topup'
                                      ? 'Wallet Top-up (Auto-skipped)'
                                      : 'Investment (Auto-skipped)'}
                                  </Text>
                                )}
                              </View>
                            </View>

                            {/* Editable Amount */}
                            <View style={styles.amountWrap}>
                              {isEditingAmount ? (
                                <View style={styles.editAmountRow}>
                                  <TextInput
                                    style={[
                                      styles.editAmountInput,
                                      {
                                        backgroundColor: colors.surface,
                                        borderColor: colors.accent,
                                        color: colors.textPrimary,
                                      },
                                    ]}
                                    keyboardType="numeric"
                                    value={editingAmountVal}
                                    onChangeText={setEditingAmountVal}
                                    autoFocus
                                    onBlur={() => handleSaveEditAmount(item.id)}
                                  />
                                  <TouchableOpacity
                                    onPress={() => handleSaveEditAmount(item.id)}
                                    style={[
                                      styles.editCheckBtn,
                                      { backgroundColor: colors.accent },
                                    ]}
                                  >
                                    <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                                  </TouchableOpacity>
                                </View>
                              ) : (
                                <TouchableOpacity
                                  onPress={() => handleStartEditAmount(item)}
                                  style={styles.amountTouchable}
                                  activeOpacity={0.7}
                                >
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
                                  <Ionicons
                                    name="pencil-outline"
                                    size={10}
                                    color={colors.textMuted}
                                  />
                                </TouchableOpacity>
                              )}
                            </View>

                            {/* Delete Button */}
                            <TouchableOpacity
                              onPress={() => handleDeleteItem(item.id)}
                              style={styles.deleteBtn}
                              activeOpacity={0.7}
                            >
                              <Ionicons
                                name="trash-outline"
                                size={15}
                                color={colors.textMuted}
                              />
                            </TouchableOpacity>
                          </View>

                          {/* Category Quick Switcher Pills */}
                          {!isIncome && (
                            <View style={styles.catPillsRow}>
                              {Object.values(getAllCategoriesMap(customCategories))
                                .filter((c) => c.id !== 'income')
                                .map((c) => {
                                  const isCatActive = item.categoryId === c.id;
                                  return (
                                    <TouchableOpacity
                                      key={c.id}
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
                                      onPress={() => handleChangeCategory(item.id, c.id)}
                                      activeOpacity={0.7}
                                    >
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
                                        {c.name}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              {onOpenAddCategory && (
                                <TouchableOpacity
                                  style={[
                                    styles.catPill,
                                    {
                                      backgroundColor: colors.surface,
                                      borderColor: colors.accent,
                                      borderStyle: 'dashed',
                                    },
                                  ]}
                                  onPress={onOpenAddCategory}
                                  activeOpacity={0.7}
                                >
                                  <Text
                                    style={[
                                      styles.catPillText,
                                      { color: colors.accent, fontWeight: '600' },
                                    ]}
                                  >
                                    + New
                                  </Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>

                  {/* Add Missed Item Button */}
                  <TouchableOpacity
                    style={[
                      styles.addMissedBtn,
                      {
                        borderColor: colors.borderLight,
                        backgroundColor: colors.surfaceElevated,
                      },
                    ]}
                    onPress={handleAddNewItem}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="add" size={16} color={colors.accent} />
                    <Text style={[styles.addMissedBtnText, { color: colors.accent }]}>
                      + Add Missed Transaction
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>

            {/* Bottom Sticky Action Bar (Only shown when items exist) */}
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
                  <Text style={[styles.bottomBarTitle, { color: colors.textSecondary }]}>
                    {selectedExpenseCount} Spends Selected
                  </Text>
                  <Text style={[styles.bottomBarTotal, { color: colors.textPrimary }]}>
                    {formatCurrency(totalSelectedExpense, settings.currencySymbol)}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.batchConfirmBtn,
                    {
                      backgroundColor:
                        selectedItems.length > 0 ? colors.accent : colors.surface,
                    },
                  ]}
                  onPress={handleConfirmBatch}
                  disabled={selectedItems.length === 0}
                  activeOpacity={0.8}
                >
                  <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
                  <Text style={styles.batchConfirmBtnText}>
                    Add {selectedItems.length} to Spends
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
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  safeContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    height: '92%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSegmentContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 6,
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
  },
  tabSegmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  tabSegmentBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  tabSegmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  loadingTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
  },
  loadingSub: {
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 260,
  },
  pickerSection: {
    gap: 16,
  },
  heroBanner: {
    alignItems: 'center',
    padding: 22,
    borderRadius: 18,
    borderWidth: 1,
    textAlign: 'center',
  },
  heroIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 12,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  samplesSection: {
    marginTop: 4,
  },
  sampleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  samplesHeader: {
    fontSize: 11,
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
    flex: 1,
  },
  sampleCardTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  sampleCardSub: {
    fontSize: 11,
    marginTop: 1,
  },
  manualToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  manualToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  manualBox: {
    gap: 10,
  },
  manualTextInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 12,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  parseManualBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  parseManualBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  reviewSection: {
    gap: 12,
  },
  analysisCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 4,
  },
  analysisHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  analysisHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bankBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analysisBankTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  analysisPeriod: {
    fontSize: 10,
    fontWeight: '500',
  },
  analysisBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    minWidth: '46%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  metricSub: {
    fontSize: 10,
    marginTop: 2,
  },
  breakdownSection: {
    gap: 8,
    marginTop: 2,
  },
  breakdownTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  progressBar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  categoryPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catSummaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 0.5,
  },
  catDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  catSummaryName: {
    fontSize: 10,
    fontWeight: '700',
  },
  catSummaryVal: {
    fontSize: 10,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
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
    fontWeight: '800',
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
  filterPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 4,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  checklistCol: {
    gap: 8,
  },
  reviewCard: {
    borderRadius: 14,
    borderWidth: 1,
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
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCenter: {
    flex: 1,
  },
  merchantTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardMerchant: {
    fontSize: 14,
    fontWeight: '700',
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  editAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editAmountInput: {
    width: 65,
    fontSize: 13,
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 6,
    borderWidth: 1,
    textAlign: 'right',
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
  microTag: {
    fontSize: 10,
    fontWeight: '700',
  },
  amountWrap: {
    alignItems: 'flex-end',
  },
  amountTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  deleteBtn: {
    padding: 4,
    marginLeft: 2,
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
  addMissedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 4,
  },
  addMissedBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  bottomBarTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  bottomBarTotal: {
    fontSize: 16,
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
  rawInspectCard: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  rawInspectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  rawInspectTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  rawInspectSub: {
    fontSize: 11,
    marginBottom: 8,
  },
  rawActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  manualAddBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualAddBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  reparseBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  reparseBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  rawTextInput: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    fontSize: 11,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  anchorDateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  anchorDateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  anchorDateLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  anchorDateSub: {
    fontSize: 10,
  },
  anchorDateBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  anchorStepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  anchorStepText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
