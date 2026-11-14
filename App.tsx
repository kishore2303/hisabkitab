import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  SafeAreaView,
  Text,
  TouchableOpacity,
  Animated,
  Platform,
  AppState,
  AppStateStatus,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';

import {
  Expense,
  QuickChip,
  TimeFilter,
  UserSettings,
  CategoryId,
  TransactionType,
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
} from './src/utils/storage';
import {
  isSameDay,
  isCurrentWeek,
  isCurrentMonth,
  formatCurrency,
} from './src/utils/formatters';
import { parseIndianFinancialSms, ParsedSmsResult } from './src/utils/smsParser';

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
import { ClipboardBanner } from './src/components/ClipboardBanner';

export default function App() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [chips, setChips] = useState<QuickChip[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [filter, setFilter] = useState<TimeFilter>('today');

  // Modals
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showSmartPaste, setShowSmartPaste] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showManageChips, setShowManageChips] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  // Clipboard Auto-Detection
  const [clipboardCandidate, setClipboardCandidate] = useState<ParsedSmsResult | null>(null);
  const dismissedClipboardTexts = useRef<Set<string>>(new Set());

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastOpacity = useMemo(() => new Animated.Value(0), []);

  const colors = THEME[settings.theme];

  // Check clipboard for copied UPI message
  const checkClipboard = async () => {
    try {
      const hasString = await Clipboard.hasStringAsync();
      if (!hasString) return;

      const text = await Clipboard.getStringAsync();
      if (!text || text.length < 8) return;

      if (dismissedClipboardTexts.current.has(text)) return;

      const parsed = parseIndianFinancialSms(text);
      if (parsed && parsed.amount) {
        setClipboardCandidate(parsed);
      }
    } catch {
      // Ignore clipboard read permission or fallback
    }
  };

  // Initial Data Load & AppState listener
  useEffect(() => {
    async function init() {
      const loadedExpenses = await loadExpenses();
      const loadedSettings = await loadSettings();
      const loadedChips = await loadQuickChips();

      setExpenses(loadedExpenses);
      setSettings(loadedSettings);
      setChips(loadedChips);

      // Check clipboard on startup
      checkClipboard();
    }
    init();

    // Check clipboard whenever app returns to active foreground
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkClipboard();
      }
    });

    return () => sub.remove();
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

  // 1-Tap Speed Dial Action
  const handleTapChip = async (chip: QuickChip) => {
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type: 'expense',
      amount: chip.amount,
      categoryId: chip.categoryId,
      note: chip.label,
      timestamp: Date.now(),
      isMicroUpi: chip.amount <= 100,
      merchant: chip.label,
    };

    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);

    triggerToast(`✓ -${formatCurrency(chip.amount, settings.currencySymbol)} ${chip.label} logged!`);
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

    const sign = type === 'income' ? '+' : '-';
    triggerToast(`✓ ${sign}${formatCurrency(amount, settings.currencySymbol)} from UPI SMS logged!`);
  };

  // Clipboard 1-Tap Confirm Action
  const handleConfirmClipboardExpense = async () => {
    if (!clipboardCandidate || !clipboardCandidate.amount) return;

    if (settings.enableHaptics) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }

    const isIncome = clipboardCandidate.type === 'income';

    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type: clipboardCandidate.type,
      amount: clipboardCandidate.amount,
      categoryId: clipboardCandidate.suggestedCategory,
      note: clipboardCandidate.merchant || (isIncome ? 'Money Received' : 'UPI Transfer'),
      merchant: clipboardCandidate.merchant,
      timestamp: Date.now(),
      isMicroUpi: !isIncome && clipboardCandidate.amount <= 100,
    };

    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);

    dismissedClipboardTexts.current.add(clipboardCandidate.rawText);
    setClipboardCandidate(null);

    const sign = isIncome ? '+' : '-';
    triggerToast(`✓ ${sign}${formatCurrency(newExpense.amount, settings.currencySymbol)} logged from clipboard!`);
  };

  const handleDismissClipboard = () => {
    if (clipboardCandidate) {
      dismissedClipboardTexts.current.add(clipboardCandidate.rawText);
    }
    setClipboardCandidate(null);
  };

  // Edit Expense Action
  const handleUpdateExpense = async (updatedExpense: Expense) => {
    const updated = expenses.map((e) =>
      e.id === updatedExpense.id ? updatedExpense : e
    );
    setExpenses(updated);
    await saveExpenses(updated);
    triggerToast('Record updated');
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
    triggerToast('Settings updated');
  };

  // Reset All
  const handleResetAllData = async () => {
    setExpenses([]);
    await saveExpenses([]);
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

      {/* Top Header */}
      <Header
        onOpenSmartPaste={() => setShowSmartPaste(true)}
        onOpenInsights={() => setShowInsights(true)}
        onOpenSettings={() => setShowSettings(true)}
        theme={settings.theme}
      />

      {/* Clipboard Auto-Detect Prompt Banner */}
      {clipboardCandidate && (
        <ClipboardBanner
          parsed={clipboardCandidate}
          currencySymbol={settings.currencySymbol}
          onConfirm={handleConfirmClipboardExpense}
          onDismiss={handleDismissClipboard}
          theme={settings.theme}
        />
      )}

      <ScrollView
        style={styles.mainScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* At-a-glance Safe To Spend & Micro-Leaks Card */}
        <SafeToSpendCard
          totalSpent={totalSpent}
          totalIncome={totalIncome}
          netSpent={netSpent}
          microUpiSpent={microSpent}
          microUpiCount={microExpenses.length}
          filter={filter}
          onFilterChange={setFilter}
          settings={settings}
          theme={settings.theme}
        />

        {/* 7-Day Spending Trend Chart */}
        <WeeklyTrendChart
          expenses={expenses}
          settings={settings}
          theme={settings.theme}
        />

        {/* 1-Tap Speed Dial Bar (Chai, Auto, Kirana, Snacks, Custom) */}
        <QuickDialBar
          chips={chips}
          onTapChip={handleTapChip}
          onOpenCustomAdd={() => setShowQuickAdd(true)}
          onOpenManageChips={() => setShowManageChips(true)}
          settings={settings}
          theme={settings.theme}
        />

        {/* Activity List with Search, Filter & Tap to Edit */}
        <ExpenseList
          expenses={filteredExpenses}
          onDeleteExpense={handleDeleteExpense}
          onEditExpense={(exp) => setEditingExpense(exp)}
          onOpenQuickAdd={() => setShowQuickAdd(true)}
          settings={settings}
          theme={settings.theme}
        />
      </ScrollView>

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

      {/* Modals */}
      <QuickAddModal
        visible={showQuickAdd}
        onClose={() => setShowQuickAdd(false)}
        onSave={handleSaveExpense}
        settings={settings}
        theme={settings.theme}
      />

      <SmartPasteModal
        visible={showSmartPaste}
        onClose={() => setShowSmartPaste(false)}
        onConfirm={handleConfirmSmsExpense}
        settings={settings}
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
        theme={settings.theme}
      />

      <EditExpenseModal
        visible={editingExpense !== null}
        expense={editingExpense}
        onClose={() => setEditingExpense(null)}
        onUpdate={handleUpdateExpense}
        onDelete={handleDeleteExpense}
        settings={settings}
        theme={settings.theme}
      />

      <SettingsModal
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        expenses={expenses}
        onResetAllData={handleResetAllData}
        theme={settings.theme}
      />
    </SafeAreaView>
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
    paddingBottom: 80,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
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
