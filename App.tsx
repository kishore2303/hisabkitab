import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  Animated,
  Platform,
  AppState,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import {
  Expense,
  QuickChip,
  TimeFilter,
  UserSettings,
  Category,
  CategoryId,
  TransactionType,
  StreakData,
  SavedImpulse,
  HabitProfileId,
  ReminderFrequency,
} from './src/types/expense';
import { THEME } from './src/constants/theme';
import {
  DEFAULT_SETTINGS,
  loadExpenses,
  saveExpenses,
  loadSettings,
  saveSettings,
  loadQuickChips,
  saveQuickChips,
  loadStreak,
  recordDailyActive,
  loadSavedImpulses,
  addSavedImpulse,
  getTodayString,
  getYesterdayString,
  hasCompletedOnboarding,
  setOnboardingCompleted,
  generateChipsFromHabits,
  loadCustomCategories,
  saveCustomCategories,
  loadMerchantRules,
  saveMerchantRules,
  clearAllStoredData,
} from './src/utils/storage';
import {
  isSimilarTransaction,
  MerchantRulesMap,
  upsertMerchantRule,
} from './src/utils/merchantMatcher';
import {
  consumeQueuedUpiNotifications,
  subscribeToUpiNotifications,
} from './src/utils/upiListenerService';
import {
  isDuplicateAutoExpense,
  parseUpiNotification,
  RawUpiNotification,
} from './src/utils/upiNotificationParser';
import {
  isSameDay,
  isCurrentWeek,
  isCurrentMonth,
  formatCurrency,
} from './src/utils/formatters';
import * as Notifications from 'expo-notifications';
import { configureReminders } from './src/utils/notifications';

import { Header } from './src/components/Header';
import { SafeToSpendCard } from './src/components/SafeToSpendCard';
import { WeeklyTrendChart } from './src/components/WeeklyTrendChart';
import { QuickDialBar } from './src/components/QuickDialBar';
import { ExpenseList } from './src/components/ExpenseList';
import { QuickAddModal } from './src/components/QuickAddModal';
import { SmartPasteModal } from './src/components/SmartPasteModal';
import { InsightsModal } from './src/components/InsightsModal';
import { SettingsModal } from './src/components/SettingsModal';
import { ManageChipsModal } from './src/components/ManageChipsModal';
import { EditExpenseModal } from './src/components/EditExpenseModal';
import { EveningSweepModal } from './src/components/EveningSweepModal';
import { SavedImpulseModal } from './src/components/SavedImpulseModal';
import { CatchUpBanner } from './src/components/CatchUpBanner';
import { OnboardingModal } from './src/components/OnboardingModal';
import { QuickAdjustModal } from './src/components/QuickAdjustModal';
import { MarketRunModal } from './src/components/MarketRunModal';
import { InsightsView } from './src/components/InsightsView';
import { AddCategoryModal } from './src/components/AddCategoryModal';
import {
  ScreenshotImportModal,
  IncomingSharePayload,
} from './src/components/ScreenshotImportModal';
import { useShareIntent } from 'expo-share-intent';

function AppContent() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [chips, setChips] = useState<QuickChip[]>([]);
  const [customCategories, setCustomCategories] = useState<Category[]>([]);
  const [merchantRules, setMerchantRules] = useState<MerchantRulesMap>({});
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [filter, setFilter] = useState<TimeFilter>('today');
  const [activeTab, setActiveTab] = useState<'home' | 'insights' | 'activity'>('home');

  // Gamification & Habit State
  const [streak, setStreak] = useState<StreakData>({
    currentStreak: 1,
    bestStreak: 1,
    lastActiveDate: getTodayString(),
    totalDaysTracked: 1,
  });
  const [savedImpulses, setSavedImpulses] = useState<SavedImpulse[]>([]);
  const [showCatchUpBanner, setShowCatchUpBanner] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Modals
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showSmartPaste, setShowSmartPaste] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showManageChips, setShowManageChips] = useState(false);
  const [showEveningSweep, setShowEveningSweep] = useState(false);
  const [showSavedVault, setShowSavedVault] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [adjustingChip, setAdjustingChip] = useState<QuickChip | null>(null);
  const [showMarketRun, setShowMarketRun] = useState(false);
  const [showScreenshotScan, setShowScreenshotScan] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [pendingSharedFile, setPendingSharedFile] = useState<IncomingSharePayload | null>(null);

  // OS Share Sheet listener (receives PDFs, screenshots, or text shared into HisabKitab)
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent({
    disabled: Platform.OS === 'web',
  });

  useEffect(() => {
    if (!hasShareIntent || !shareIntent) return;

    const firstFile = shareIntent.files?.[0];
    if (firstFile?.path) {
      setPendingSharedFile({
        uri: firstFile.path,
        fileName: firstFile.fileName,
        mimeType: firstFile.mimeType,
      });
      setShowScreenshotScan(true);
      resetShareIntent();
    } else if (shareIntent.text) {
      setPendingSharedFile({ text: shareIntent.text });
      setShowScreenshotScan(true);
      resetShareIntent();
    }
  }, [hasShareIntent, shareIntent]);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastOpacity = useMemo(() => new Animated.Value(0), []);
  const homeScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const expensesRef = useRef<Expense[]>(expenses);
  const merchantRulesRef = useRef<MerchantRulesMap>(merchantRules);
  const isHydratedRef = useRef<boolean>(false);
  const pendingAutoNotificationsRef = useRef<RawUpiNotification[]>([]);
  expensesRef.current = expenses;
  merchantRulesRef.current = merchantRules;

  const colors = THEME[settings.theme];

  // Initial Data Load
  useEffect(() => {
    async function init() {
      const [
        loadedExpenses,
        loadedSettings,
        loadedChips,
        loadedCustomCategories,
        loadedMerchantRules,
        loadedStreak,
        loadedImpulses,
        completedOnboarding,
      ] = await Promise.all([
        loadExpenses(),
        loadSettings(),
        loadQuickChips(),
        loadCustomCategories(),
        loadMerchantRules(),
        loadStreak(),
        loadSavedImpulses(),
        hasCompletedOnboarding(),
      ]);

      // Update refs synchronously BEFORE marking hydrated so background UPI
      // listeners can never merge against an empty [] array.
      expensesRef.current = loadedExpenses;
      merchantRulesRef.current = loadedMerchantRules;
      isHydratedRef.current = true;

      setExpenses(loadedExpenses);
      setSettings(loadedSettings);
      setChips(loadedChips);
      setCustomCategories(loadedCustomCategories);
      setMerchantRules(loadedMerchantRules);
      setStreak(loadedStreak);
      setSavedImpulses(loadedImpulses);

      // Drain any UPI notifications that arrived during initial hydration
      if (Platform.OS === 'android') {
        const queued = await consumeQueuedUpiNotifications();
        const buffered = pendingAutoNotificationsRef.current;
        pendingAutoNotificationsRef.current = [];
        const allPending = [...buffered, ...queued];
        if (allPending.length > 0) {
          await ingestUpiNotifications(allPending);
        }
      }

      // Trigger first-launch onboarding if not completed
      if (!completedOnboarding) {
        setShowOnboarding(true);
      } else if (Platform.OS !== 'web') {
        // Ensure scheduled reminders are active
        await configureReminders(loadedSettings.reminderFrequency).catch((err) => {
          console.warn('Reminders configuration skipped', err);
        });
      }

      // Only trigger gentle catch-up banner if user has an established habit (>= 2 days tracked) and missed logging
      const today = getTodayString();
      const yesterday = getYesterdayString();
      if (
        loadedStreak.totalDaysTracked >= 2 &&
        loadedStreak.lastActiveDate &&
        loadedStreak.lastActiveDate !== today &&
        loadedStreak.lastActiveDate !== yesterday
      ) {
        setShowCatchUpBanner(true);
      }
    }
    init();
  }, []);

  // Handle tapped notification interaction
  useEffect(() => {
    if (Platform.OS === 'web') return;
    try {
      const sub = Notifications.addNotificationResponseReceivedListener((response) => {
        const screen = response?.notification?.request?.content?.data?.screen;
        if (screen === 'evening_sweep') {
          setShowEveningSweep(true);
        }
      });
      return () => sub?.remove?.();
    } catch (err) {
      console.warn('Notifications listener unavailable', err);
    }
  }, []);

  // Live & queued UPI Notification Auto-Capture (GPay / PhonePe / Paytm / Bank SMS)
  const ingestUpiNotifications = async (rawList: RawUpiNotification[]) => {
    if (!rawList || rawList.length === 0) return;

    // Never merge or overwrite storage before initial hydration completes
    if (!isHydratedRef.current) {
      pendingAutoNotificationsRef.current.push(...rawList);
      return;
    }

    const currentExpenses = [...expensesRef.current];
    const rules = merchantRulesRef.current;
    const newlyAdded: Expense[] = [];

    for (const raw of rawList) {
      const parsed = parseUpiNotification(raw, rules);
      if (!parsed) continue;
      if (isDuplicateAutoExpense(parsed, [...newlyAdded, ...currentExpenses])) {
        continue;
      }

      newlyAdded.push({
        id: `auto-${parsed.timestamp}-${Math.random().toString(36).substr(2, 4)}`,
        type: parsed.type,
        amount: parsed.amount,
        categoryId: parsed.categoryId,
        merchant: parsed.merchant,
        note: `${parsed.sourceApp} auto-captured`,
        timestamp: parsed.timestamp,
        isMicroUpi: parsed.type === 'expense' && parsed.amount <= 100,
        rawSms: parsed.rawText,
      });
    }

    if (newlyAdded.length === 0) return;

    const updated = [...newlyAdded, ...currentExpenses].sort(
      (a, b) => b.timestamp - a.timestamp
    );
    expensesRef.current = updated;
    setExpenses(updated);
    await saveExpenses(updated);
    await updateStreakOnActive();

    const first = newlyAdded[0];
    const sign = first.type === 'income' ? '+' : '-';
    if (newlyAdded.length === 1) {
      triggerToast(
        `⚡ Auto-logged ${sign}${formatCurrency(first.amount, settings.currencySymbol)} (${first.merchant})`
      );
    } else {
      triggerToast(`⚡ Auto-logged ${newlyAdded.length} UPI transactions`);
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    if (isHydratedRef.current) {
      consumeQueuedUpiNotifications().then(ingestUpiNotifications);
    }
    const unsubLive = subscribeToUpiNotifications((notif) => {
      ingestUpiNotifications([notif]);
    });
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && isHydratedRef.current) {
        consumeQueuedUpiNotifications().then(ingestUpiNotifications);
      }
    });

    return () => {
      unsubLive();
      appStateSub.remove();
    };
  }, []);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    Animated.sequence([
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.delay(1800),
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setToastMessage(null));
  };

  const updateStreakOnActive = async () => {
    const updated = await recordDailyActive();
    setStreak(updated);
    setShowCatchUpBanner(false);
  };

  // Habit & Budget Personalization Finish
  const handleCompleteOnboarding = async (
    selectedHabits: HabitProfileId[],
    monthlyBudget: number,
    reminderFrequency: ReminderFrequency
  ) => {
    const tailoredChips = generateChipsFromHabits(selectedHabits);
    setChips(tailoredChips);
    await saveQuickChips(tailoredChips);

    const updatedSettings: UserSettings = {
      ...settings,
      monthlyBudget,
      reminderFrequency,
    };
    setSettings(updatedSettings);
    await saveSettings(updatedSettings);

    // Schedule notifications with the OS
    if (Platform.OS !== 'web') {
      await configureReminders(reminderFrequency);
    }

    await setOnboardingCompleted(true);
    setShowOnboarding(false);
    triggerToast(
      `⚡ Limit set to ${formatCurrency(monthlyBudget, settings.currencySymbol)}/mo & 1-Tap Speed Dial tailored!`
    );
  };

  const handleSkipOnboarding = async () => {
    await setOnboardingCompleted(true);
    setShowOnboarding(false);
  };

  // Speed Dial Tap: Opens Quick Adjust Sheet with default pre-filled
  const handleTapChip = (chip: QuickChip) => {
    setAdjustingChip(chip);
  };

  const handleConfirmAdjustChip = async (
    amount: number,
    updateDefault: boolean,
    newDefaultUnitPrice?: number
  ) => {
    if (!adjustingChip) return;
    const chip = adjustingChip;

    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type: 'expense',
      amount,
      categoryId: chip.categoryId,
      note: chip.label,
      timestamp: Date.now(),
      isMicroUpi: amount <= 100,
      merchant: chip.label,
    };

    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);
    await updateStreakOnActive();

    // If user asked to save this new unit price as default for the chip
    if (updateDefault && newDefaultUnitPrice && newDefaultUnitPrice !== chip.amount) {
      const updatedChips = chips.map((c) =>
        c.id === chip.id ? { ...c, amount: newDefaultUnitPrice } : c
      );
      setChips(updatedChips);
      await saveQuickChips(updatedChips);
    }

    setAdjustingChip(null);
    triggerToast(`✓ -${formatCurrency(amount, settings.currencySymbol)} ${chip.label} logged!`);
  };

  const handleConfirmMarketRun = async (
    total: number,
    items: { id: string; amount: number; label: string }[],
    consolidate: boolean
  ) => {
    if (consolidate) {
      const summary = items.map((i) => `${i.label} (₹${i.amount})`).join(', ');
      const newExpense: Expense = {
        id: `exp-${Date.now()}`,
        type: 'expense',
        amount: total,
        categoryId: 'groceries',
        note: `Sunday Veggie Market (${items.length} stalls: ${summary})`,
        merchant: 'Sunday Veggie Market',
        timestamp: Date.now(),
        isMicroUpi: false,
      };
      const updated = [newExpense, ...expenses];
      setExpenses(updated);
      await saveExpenses(updated);
    } else {
      const newExpenses: Expense[] = items.map((item, idx) => ({
        id: `exp-${Date.now()}-${idx}`,
        type: 'expense',
        amount: item.amount,
        categoryId: 'groceries',
        note: item.label,
        merchant: `Veggie Stall: ${item.label}`,
        timestamp: Date.now() - idx * 1000 * 60,
        isMicroUpi: item.amount <= 100,
      }));
      const updated = [...newExpenses, ...expenses];
      setExpenses(updated);
      await saveExpenses(updated);
    }
    await updateStreakOnActive();
    setShowMarketRun(false);
    triggerToast(
      `✓ Logged ${formatCurrency(total, settings.currencySymbol)} Sunday Veggie Market (${items.length} stalls)!`
    );
  };

  // Custom Numpad Add Action
  const handleSaveExpense = async (
    amount: number,
    categoryId: CategoryId,
    note: string,
    type: TransactionType = 'expense'
  ) => {
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type,
      amount,
      categoryId,
      note,
      timestamp: Date.now(),
      isMicroUpi: type === 'expense' && amount <= 100,
      merchant: note || undefined,
    };

    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);
    await updateStreakOnActive();

    const sign = type === 'income' ? '+' : '-';
    triggerToast(`✓ ${sign}${formatCurrency(amount, settings.currencySymbol)} ${type === 'income' ? 'credit' : 'spent'} saved!`);
  };

  // Smart Paste SMS Action
  const handleConfirmSmsExpense = async (
    amount: number,
    categoryId: CategoryId,
    note: string,
    merchant: string,
    type: TransactionType = 'expense'
  ) => {
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type,
      amount,
      categoryId,
      note,
      merchant,
      timestamp: Date.now(),
      isMicroUpi: type === 'expense' && amount <= 100,
    };

    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);
    await updateStreakOnActive();

    const sign = type === 'income' ? '+' : '-';
    triggerToast(`✓ ${sign}${formatCurrency(amount, settings.currencySymbol)} from UPI SMS logged!`);
  };

  // Evening 30s Sweep Confirm Action
  const handleConfirmSweep = async (
    items: { label: string; amount: number; categoryId: CategoryId }[]
  ) => {
    const newItems: Expense[] = items.map((it, idx) => ({
      id: `exp-${Date.now()}-${idx}`,
      type: 'expense',
      amount: it.amount,
      categoryId: it.categoryId,
      note: it.label,
      merchant: it.label,
      timestamp: Date.now(),
      isMicroUpi: it.amount <= 100,
    }));

    const updated = [...newItems, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);
    await updateStreakOnActive();

    const total = items.reduce((sum, it) => sum + it.amount, 0);
    triggerToast(`🔥 Wrapped up day! -${formatCurrency(total, settings.currencySymbol)} across ${items.length} items logged.`);
  };

  // Batch Confirm from Screenshot Scan
  const handleConfirmBatchScreenshot = async (newExpenses: Expense[]) => {
    if (!newExpenses || newExpenses.length === 0) return;

    const updated = [...newExpenses, ...expenses].sort((a, b) => b.timestamp - a.timestamp);
    setExpenses(updated);
    await saveExpenses(updated);
    await updateStreakOnActive();

    const totalExpense = newExpenses
      .filter((e) => e.type === 'expense')
      .reduce((sum, e) => sum + e.amount, 0);

    triggerToast(
      `✓ Logged ${newExpenses.length} transactions (${formatCurrency(totalExpense, settings.currencySymbol)})`
    );
  };

  // Add Saved Impulse Action
  const handleAddImpulseItem = async (title: string, amount: number) => {
    const updated = await addSavedImpulse(title, amount);
    setSavedImpulses(updated);
    triggerToast(`🏆 +${formatCurrency(amount, settings.currencySymbol)} saved from impulse buys!`);
  };

  // Quick Catch-Up Action
  const handleQuickCatchUp = async (amount: number) => {
    const catchUpExpense: Expense = {
      id: `exp-${Date.now()}-catchup`,
      type: 'expense',
      amount,
      categoryId: 'other',
      note: 'Petty fund catch-up (chai & commute)',
      merchant: 'Daily Petty Fund',
      timestamp: Date.now(),
      isMicroUpi: false,
    };

    const updated = [catchUpExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);
    await updateStreakOnActive();

    triggerToast(`🔥 Streak saved! -${formatCurrency(amount, settings.currencySymbol)} petty fund logged.`);
  };

  // Edit Expense Action (with optional bulk sync to similar vendor transactions + learned rule)
  const handleUpdateExpense = async (
    updatedExpense: Expense,
    applyToSimilar = false
  ) => {
    const originalExpense = expenses.find((e) => e.id === updatedExpense.id);
    let syncedCount = 0;

    const updated = expenses.map((e) => {
      if (e.id === updatedExpense.id) return updatedExpense;
      if (
        applyToSimilar &&
        originalExpense &&
        isSimilarTransaction(originalExpense, e)
      ) {
        syncedCount += 1;
        return {
          ...e,
          categoryId: updatedExpense.categoryId,
          merchant: updatedExpense.merchant || e.merchant,
        };
      }
      return e;
    });

    setExpenses(updated);
    await saveExpenses(updated);

    // Remember vendor -> category/label rule for future imports
    const vendorKeys = [
      originalExpense?.merchant,
      originalExpense?.note,
      updatedExpense.merchant,
    ];
    if (vendorKeys.some(Boolean)) {
      const nextRules = upsertMerchantRule(
        merchantRules,
        vendorKeys,
        updatedExpense.categoryId,
        updatedExpense.merchant
      );
      setMerchantRules(nextRules);
      await saveMerchantRules(nextRules);
    }

    if (syncedCount > 0) {
      triggerToast(
        `Updated ${syncedCount + 1} matching transactions & saved rule`
      );
    } else {
      triggerToast('Record updated');
    }
  };

  // Delete Expense
  const handleDeleteExpense = async (id: string) => {
    const updated = expenses.filter((e) => e.id !== id);
    setExpenses(updated);
    await saveExpenses(updated);
    triggerToast('Record removed');
  };

  // Save Custom Chips
  const handleSaveChips = async (newChips: QuickChip[]) => {
    setChips(newChips);
    await saveQuickChips(newChips);
    triggerToast('Speed dial chips updated');
  };

  // Update Settings
  const handleUpdateSettings = async (newSettings: UserSettings) => {
    setSettings(newSettings);
    await saveSettings(newSettings);
    if (Platform.OS !== 'web') {
      await configureReminders(newSettings.reminderFrequency);
    }
    triggerToast('Settings updated & reminders scheduled');
  };

  // Reset All
  const handleResetAllData = async () => {
    expensesRef.current = [];
    merchantRulesRef.current = {};
    setExpenses([]);
    setCustomCategories([]);
    setMerchantRules({});
    await clearAllStoredData();
    triggerToast('All data cleared');
  };

  // Filtered expenses for active timeframe
  const filteredExpenses = useMemo(() => {
    const now = Date.now();
    return expenses.filter((exp) => {
      if (filter === 'today') return isSameDay(exp.timestamp, now);
      if (filter === 'week') return isCurrentWeek(exp.timestamp);
      if (filter === 'month') return isCurrentMonth(exp.timestamp);
      return true;
    });
  }, [expenses, filter]);

  // Separate Expenses (Money Out) vs Credits (Money In)
  const expenseItems = useMemo(
    () => filteredExpenses.filter((e) => e.type !== 'income'),
    [filteredExpenses]
  );

  const incomeItems = useMemo(
    () => filteredExpenses.filter((e) => e.type === 'income'),
    [filteredExpenses]
  );

  // Totals
  const totalSpent = useMemo(
    () => expenseItems.reduce((sum, e) => sum + e.amount, 0),
    [expenseItems]
  );

  const totalIncome = useMemo(
    () => incomeItems.reduce((sum, e) => sum + e.amount, 0),
    [incomeItems]
  );

  const netSpent = Math.max(0, totalSpent - totalIncome);

  // Always compute current month's net spend so SafeToSpendCard's
  // "Monthly Budget Left" & "Safe Daily" stay consistent across Today/Week/Month tabs
  const monthlyNetSpent = useMemo(() => {
    const thisMonth = expenses.filter((e) => isCurrentMonth(e.timestamp));
    const mOut = thisMonth
      .filter((e) => e.type !== 'income')
      .reduce((sum, e) => sum + e.amount, 0);
    const mIn = thisMonth
      .filter((e) => e.type === 'income')
      .reduce((sum, e) => sum + e.amount, 0);
    return Math.max(0, mOut - mIn);
  }, [expenses]);

  const microExpenses = useMemo(
    () => expenseItems.filter((e) => e.amount <= 100),
    [expenseItems]
  );

  const microSpent = useMemo(
    () => microExpenses.reduce((sum, e) => sum + e.amount, 0),
    [microExpenses]
  );

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[
        styles.safeArea,
        { backgroundColor: colors.bg },
      ]}
    >
      <StatusBar style={settings.theme === 'dark' ? 'light' : 'dark'} />

      {/* Floating Success Toast */}
      {toastMessage && (
        <Animated.View
          style={[
            styles.toast,
            {
              backgroundColor: colors.accent,
              opacity: toastOpacity,
            },
          ]}
        >
          <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </Animated.View>
      )}

      {/* Clean, Uncluttered Header */}
      <Header
        streak={streak}
        onPressLogo={() => {
          if (settings.enableHaptics) {
            try {
              Haptics.selectionAsync();
            } catch {}
          }
          setActiveTab('home');
          homeScrollRef.current?.scrollTo({ y: 0, animated: true });
        }}
        onOpenEveningSweep={() => setShowEveningSweep(true)}
        onOpenSmartPaste={() => setShowSmartPaste(true)}
        onOpenScreenshotScan={() => setShowScreenshotScan(true)}
        onOpenSettings={() => setShowSettings(true)}
        theme={settings.theme}
      />

      {/* Forgiving Catch-Up Banner (if missed a day) */}
      {showCatchUpBanner && (
        <CatchUpBanner
          streak={streak}
          settings={settings}
          onQuickCatchUp={handleQuickCatchUp}
          onOpenEveningSweep={() => {
            setShowCatchUpBanner(false);
            setShowEveningSweep(true);
          }}
          onDismiss={() => setShowCatchUpBanner(false)}
          theme={settings.theme}
        />
      )}

      {activeTab === 'home' && (
        <ScrollView
          ref={homeScrollRef}
          style={styles.mainScroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* At-a-glance Safe To Spend & Micro-Leaks Card */}
          <SafeToSpendCard
            totalSpent={totalSpent}
            totalIncome={totalIncome}
            netSpent={netSpent}
            monthlyNetSpent={monthlyNetSpent}
            microUpiSpent={microSpent}
            microUpiCount={microExpenses.length}
            filter={filter}
            onFilterChange={setFilter}
            onOpenInsights={() => setActiveTab('insights')}
            onOpenSavedVault={() => setShowSavedVault(true)}
            settings={settings}
            theme={settings.theme}
          />

          {/* 1-Tap Speed Dial Bar */}
          <QuickDialBar
            chips={chips}
            onTapChip={handleTapChip}
            onOpenCustomAdd={() => setShowQuickAdd(true)}
            onOpenManageChips={() => setShowManageChips(true)}
            onOpenMarketRun={() => setShowMarketRun(true)}
            settings={settings}
            customCategories={customCategories}
            theme={settings.theme}
          />

          {/* Recent Transactions Preview (latest 5) */}
          <ExpenseList
            expenses={filteredExpenses.slice(0, 5)}
            onDeleteExpense={handleDeleteExpense}
            onEditExpense={(exp) => setEditingExpense(exp)}
            onOpenQuickAdd={() => setShowQuickAdd(true)}
            settings={settings}
            customCategories={customCategories}
            theme={settings.theme}
          />

          {filteredExpenses.length > 5 && (
            <TouchableOpacity
              style={[
                styles.viewAllBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => setActiveTab('activity')}
              activeOpacity={0.75}
            >
              <Text style={[styles.viewAllText, { color: colors.accent }]}>
                View all {filteredExpenses.length} transactions
              </Text>
              <Ionicons name="arrow-forward" size={14} color={colors.accent} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {activeTab === 'insights' && (
        <InsightsView
          expenses={expenses}
          settings={settings}
          customCategories={customCategories}
          onEditExpense={(exp) => setEditingExpense(exp)}
          theme={settings.theme}
        />
      )}

      {activeTab === 'activity' && (
        <ScrollView
          style={styles.mainScroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Time Filter Bar */}
          <View
            style={[
              styles.activityFilterBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {(['today', 'week', 'month', 'all'] as TimeFilter[]).map((tf) => {
              const active = filter === tf;
              const labelMap: Record<TimeFilter, string> = {
                today: 'Today',
                week: 'Week',
                month: 'Month',
                all: 'All',
              };
              return (
                <TouchableOpacity
                  key={tf}
                  style={[
                    styles.activityFilterPill,
                    active && { backgroundColor: colors.accent },
                  ]}
                  onPress={() => setFilter(tf)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.activityFilterText,
                      { color: active ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    {labelMap[tf]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ExpenseList
            expenses={filteredExpenses}
            onDeleteExpense={handleDeleteExpense}
            onEditExpense={(exp) => setEditingExpense(exp)}
            onOpenQuickAdd={() => setShowQuickAdd(true)}
            settings={settings}
            customCategories={customCategories}
            theme={settings.theme}
          />
        </ScrollView>
      )}

      {/* Floating Action Button (FAB) for Instant Numpad Add */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.accent }]}
        onPress={() => {
          if (settings.enableHaptics) {
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            } catch {}
          }
          setShowQuickAdd(true);
        }}
        activeOpacity={0.85}
        accessibilityLabel="Add New Entry"
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Clean 3-Tab Bottom Navigation */}
      <View
        style={[
          styles.bottomNav,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        {(
          [
            { id: 'home', label: 'Home', icon: 'home', iconOutline: 'home-outline' },
            {
              id: 'insights',
              label: 'Insights',
              icon: 'pie-chart',
              iconOutline: 'pie-chart-outline',
            },
            { id: 'activity', label: 'Activity', icon: 'list', iconOutline: 'list-outline' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={styles.bottomNavItem}
              onPress={() => {
                if (settings.enableHaptics) {
                  try {
                    Haptics.selectionAsync();
                  } catch {}
                }
                setActiveTab(tab.id);
              }}
              activeOpacity={0.75}
            >
              <Ionicons
                name={(isActive ? tab.icon : tab.iconOutline) as any}
                size={20}
                color={isActive ? colors.accent : colors.textMuted}
              />
              <Text
                style={[
                  styles.bottomNavLabel,
                  {
                    color: isActive ? colors.accent : colors.textMuted,
                    fontWeight: isActive ? '800' : '600',
                  },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Modals */}
      <QuickAdjustModal
        visible={!!adjustingChip}
        onClose={() => setAdjustingChip(null)}
        chip={adjustingChip}
        onConfirm={handleConfirmAdjustChip}
        onOpenMarketRun={() => setShowMarketRun(true)}
        settings={settings}
        customCategories={customCategories}
        theme={settings.theme}
      />

      <MarketRunModal
        visible={showMarketRun}
        onClose={() => setShowMarketRun(false)}
        onConfirmMarketRun={handleConfirmMarketRun}
        settings={settings}
        theme={settings.theme}
      />

      <OnboardingModal
        visible={showOnboarding}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
        settings={settings}
        theme={settings.theme}
      />

      <EveningSweepModal
        visible={showEveningSweep}
        onClose={() => setShowEveningSweep(false)}
        quickChips={chips}
        onConfirmSweep={handleConfirmSweep}
        settings={settings}
        customCategories={customCategories}
        theme={settings.theme}
      />

      <SavedImpulseModal
        visible={showSavedVault}
        onClose={() => setShowSavedVault(false)}
        savedImpulses={savedImpulses}
        onAddImpulse={handleAddImpulseItem}
        settings={settings}
        theme={settings.theme}
      />

      <QuickAddModal
        visible={showQuickAdd}
        onClose={() => setShowQuickAdd(false)}
        onSave={handleSaveExpense}
        settings={settings}
        customCategories={customCategories}
        onOpenAddCategory={() => setShowAddCategory(true)}
        theme={settings.theme}
      />

      <SmartPasteModal
        visible={showSmartPaste}
        onClose={() => setShowSmartPaste(false)}
        onConfirm={handleConfirmSmsExpense}
        onOpenScreenshotScan={() => setShowScreenshotScan(true)}
        settings={settings}
        customCategories={customCategories}
        theme={settings.theme}
      />

      <ScreenshotImportModal
        visible={showScreenshotScan}
        onClose={() => setShowScreenshotScan(false)}
        onConfirmBatch={handleConfirmBatchScreenshot}
        existingExpenses={expenses}
        initialSharedFile={pendingSharedFile}
        onClearSharedFile={() => setPendingSharedFile(null)}
        settings={settings}
        customCategories={customCategories}
        merchantRules={merchantRules}
        onLearnMerchantRules={async (rulesToLearn) => {
          let nextRules = merchantRules;
          for (const r of rulesToLearn) {
            nextRules = upsertMerchantRule(
              nextRules,
              r.vendorTexts,
              r.categoryId,
              r.merchantLabel
            );
          }
          setMerchantRules(nextRules);
          await saveMerchantRules(nextRules);
        }}
        onOpenAddCategory={() => setShowAddCategory(true)}
        theme={settings.theme}
      />

      <InsightsModal
        visible={showInsights}
        onClose={() => setShowInsights(false)}
        expenses={expenses}
        settings={settings}
        theme={settings.theme}
      />

      <ManageChipsModal
        visible={showManageChips}
        onClose={() => setShowManageChips(false)}
        chips={chips}
        onSaveChips={handleSaveChips}
        settings={settings}
        customCategories={customCategories}
        theme={settings.theme}
      />

      <EditExpenseModal
        visible={editingExpense !== null}
        expense={editingExpense}
        allExpenses={expenses}
        onClose={() => setEditingExpense(null)}
        onUpdate={handleUpdateExpense}
        onDelete={handleDeleteExpense}
        settings={settings}
        customCategories={customCategories}
        onOpenAddCategory={() => setShowAddCategory(true)}
        theme={settings.theme}
      />

      <AddCategoryModal
        visible={showAddCategory}
        onClose={() => setShowAddCategory(false)}
        onSaveCategory={(newCat) => {
          const updated = [...customCategories, newCat];
          setCustomCategories(updated);
          saveCustomCategories(updated);
          triggerToast(`Added "${newCat.name}" category`);
        }}
        enableHaptics={settings.enableHaptics}
        theme={settings.theme}
      />

      <SettingsModal
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        expenses={expenses}
        onResetAllData={handleResetAllData}
        onOpenInsights={() => setShowInsights(true)}
        onOpenSavedVault={() => setShowSavedVault(true)}
        onOpenEveningSweep={() => setShowEveningSweep(true)}
        onOpenOnboarding={() => setShowOnboarding(true)}
        onSimulateUpiNotification={(notif) => {
          ingestUpiNotifications([notif]);
        }}
        theme={settings.theme}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? 25 : 0,
  },
  mainScroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 92,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 84,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginTop: 4,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  activityFilterBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  activityFilterPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
  },
  activityFilterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 6 : 10,
    paddingHorizontal: 12,
  },
  bottomNavItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  bottomNavLabel: {
    fontSize: 11,
  },
  toast: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 35 : 55,
    alignSelf: 'center',
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
