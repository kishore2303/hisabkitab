import React, { useEffect, useState, useMemo } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  SafeAreaView,
  Text,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import {
  Expense,
  QuickChip,
  TimeFilter,
  UserSettings,
  CategoryId,
} from './src/types/expense';
import { THEME } from './src/constants/theme';
import {
  DEFAULT_SETTINGS,
  loadExpenses,
  saveExpenses,
  loadSettings,
  saveSettings,
  loadQuickChips,
} from './src/utils/storage';
import {
  isSameDay,
  isCurrentWeek,
  isCurrentMonth,
  formatCurrency,
} from './src/utils/formatters';

import { Header } from './src/components/Header';
import { SafeToSpendCard } from './src/components/SafeToSpendCard';
import { QuickDialBar } from './src/components/QuickDialBar';
import { ExpenseList } from './src/components/ExpenseList';
import { QuickAddModal } from './src/components/QuickAddModal';
import { SmartPasteModal } from './src/components/SmartPasteModal';
import { InsightsModal } from './src/components/InsightsModal';
import { SettingsModal } from './src/components/SettingsModal';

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

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastOpacity = useMemo(() => new Animated.Value(0), []);

  const colors = THEME[settings.theme];

  // Load initial data
  useEffect(() => {
    async function init() {
      const loadedExpenses = await loadExpenses();
      const loadedSettings = await loadSettings();
      const loadedChips = await loadQuickChips();

      setExpenses(loadedExpenses);
      setSettings(loadedSettings);
      setChips(loadedChips);
    }
    init();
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

    triggerToast(`✓ ${formatCurrency(chip.amount, settings.currencySymbol)} ${chip.label} logged!`);
  };

  // Custom Numpad Add Action
  const handleSaveExpense = async (
    amount: number,
    categoryId: CategoryId,
    note: string
  ) => {
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      amount,
      categoryId,
      note,
      timestamp: Date.now(),
      isMicroUpi: amount <= 100,
      merchant: note || undefined,
    };

    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);

    triggerToast(`✓ ${formatCurrency(amount, settings.currencySymbol)} saved!`);
  };

  // Smart Paste SMS Action
  const handleConfirmSmsExpense = async (
    amount: number,
    categoryId: CategoryId,
    note: string,
    merchant: string
  ) => {
    const newExpense: Expense = {
      id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      amount,
      categoryId,
      note,
      merchant,
      timestamp: Date.now(),
      isMicroUpi: amount <= 100,
    };

    const updated = [newExpense, ...expenses];
    setExpenses(updated);
    await saveExpenses(updated);

    triggerToast(`✓ ${formatCurrency(amount, settings.currencySymbol)} from UPI SMS logged!`);
  };

  // Delete Expense
  const handleDeleteExpense = async (id: string) => {
    const updated = expenses.filter((e) => e.id !== id);
    setExpenses(updated);
    await saveExpenses(updated);
    triggerToast('Expense removed');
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

  // Totals
  const totalSpent = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const microExpenses = useMemo(
    () => filteredExpenses.filter((e) => e.amount <= 100),
    [filteredExpenses]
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

      <ScrollView
        style={styles.mainScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* At-a-glance Safe To Spend & Micro-Leaks Card */}
        <SafeToSpendCard
          totalSpent={totalSpent}
          microUpiSpent={microSpent}
          microUpiCount={microExpenses.length}
          filter={filter}
          onFilterChange={setFilter}
          settings={settings}
          theme={settings.theme}
        />

        {/* 1-Tap Speed Dial Bar (Chai, Auto, Kirana, Snacks) */}
        <QuickDialBar
          chips={chips}
          onTapChip={handleTapChip}
          onOpenCustomAdd={() => setShowQuickAdd(true)}
          settings={settings}
          theme={settings.theme}
        />

        {/* Expense List */}
        <ExpenseList
          expenses={filteredExpenses}
          onDeleteExpense={handleDeleteExpense}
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
        accessibilityLabel="Add New Expense"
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
