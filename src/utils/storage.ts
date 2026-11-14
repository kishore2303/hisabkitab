import AsyncStorage from '@react-native-async-storage/async-storage';
import { Expense, QuickChip, UserSettings } from '../types/expense';
import { DEFAULT_QUICK_CHIPS } from '../constants/categories';

const EXPENSES_KEY = '@paisa_expenses_v1';
const SETTINGS_KEY = '@paisa_settings_v1';
const CHIPS_KEY = '@paisa_chips_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  currencySymbol: '₹',
  currencyCode: 'INR',
  monthlyBudget: 25000,
  dailyMicroBudget: 300,
  enableHaptics: true,
  theme: 'dark',
};

const SEED_EXPENSES: Expense[] = [
  {
    id: 'seed-1',
    amount: 15,
    categoryId: 'food',
    note: 'Chai & biscuit at corner stall',
    merchant: 'Ramesh Tea Stall',
    timestamp: Date.now() - 1000 * 60 * 45, // 45 mins ago
    isMicroUpi: true,
  },
  {
    id: 'seed-2',
    amount: 35,
    categoryId: 'commute',
    note: 'Auto to Metro Station',
    merchant: 'Auto Rickshaw UPI',
    timestamp: Date.now() - 1000 * 60 * 180, // 3 hours ago
    isMicroUpi: true,
  },
  {
    id: 'seed-3',
    amount: 180,
    categoryId: 'food',
    note: 'Lunch Thali',
    merchant: 'Udupi Upahar',
    timestamp: Date.now() - 1000 * 60 * 300, // 5 hours ago
    isMicroUpi: false,
  },
  {
    id: 'seed-4',
    amount: 85,
    categoryId: 'groceries',
    note: 'Curd & Bread',
    merchant: 'Blinkit',
    timestamp: Date.now() - 1000 * 60 * 60 * 26, // Yesterday
    isMicroUpi: true,
  },
  {
    id: 'seed-5',
    amount: 20,
    categoryId: 'food',
    note: 'Cutting Chai with friend',
    merchant: 'Chai Point',
    timestamp: Date.now() - 1000 * 60 * 60 * 28, // Yesterday
    isMicroUpi: true,
  },
];

export async function loadExpenses(): Promise<Expense[]> {
  try {
    const json = await AsyncStorage.getItem(EXPENSES_KEY);
    if (!json) {
      // First launch: Seed with sample expenses
      await saveExpenses(SEED_EXPENSES);
      return SEED_EXPENSES;
    }
    return JSON.parse(json);
  } catch (err) {
    console.error('Failed to load expenses', err);
    return [];
  }
}

export async function saveExpenses(expenses: Expense[]): Promise<void> {
  try {
    await AsyncStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
  } catch (err) {
    console.error('Failed to save expenses', err);
  }
}

export async function loadSettings(): Promise<UserSettings> {
  try {
    const json = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!json) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(json) };
  } catch (err) {
    console.error('Failed to load settings', err);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save settings', err);
  }
}

export async function loadQuickChips(): Promise<QuickChip[]> {
  try {
    const json = await AsyncStorage.getItem(CHIPS_KEY);
    if (!json) return DEFAULT_QUICK_CHIPS;
    return JSON.parse(json);
  } catch (err) {
    console.error('Failed to load quick chips', err);
    return DEFAULT_QUICK_CHIPS;
  }
}

export async function saveQuickChips(chips: QuickChip[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CHIPS_KEY, JSON.stringify(chips));
  } catch (err) {
    console.error('Failed to save quick chips', err);
  }
}

export function exportExpensesToCsv(expenses: Expense[]): string {
  const headers = ['ID', 'Date', 'Amount', 'Category', 'Merchant', 'Note', 'IsMicroUpi'];
  const rows = expenses.map((exp) => [
    exp.id,
    new Date(exp.timestamp).toISOString(),
    exp.amount.toString(),
    exp.categoryId,
    `"${(exp.merchant || '').replace(/"/g, '""')}"`,
    `"${(exp.note || '').replace(/"/g, '""')}"`,
    exp.isMicroUpi ? 'Yes' : 'No',
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
