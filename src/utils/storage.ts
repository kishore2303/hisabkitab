import AsyncStorage from '@react-native-async-storage/async-storage';
import { Expense, QuickChip, SavedImpulse, StreakData, TransactionType, UserSettings } from '../types/expense';
import { DEFAULT_QUICK_CHIPS } from '../constants/categories';
import { HABIT_OPTIONS } from '../constants/habits';

const EXPENSES_KEY = '@paisa_expenses_v1';
const SETTINGS_KEY = '@paisa_settings_v1';
const CHIPS_KEY = '@paisa_chips_v1';
const STREAK_KEY = '@paisa_streak_v1';
const IMPULSES_KEY = '@paisa_saved_impulses_v1';
const ONBOARDING_KEY = '@paisa_onboarding_completed_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  currencySymbol: '₹',
  currencyCode: 'INR',
  monthlyBudget: 25000,
  dailyMicroBudget: 300,
  enableHaptics: true,
  theme: 'dark',
  reminderFrequency: '3x_daily',
};

const SEED_EXPENSES: Expense[] = [
  {
    id: 'seed-1',
    type: 'expense',
    amount: 15,
    categoryId: 'food',
    note: 'Chai & biscuit at corner stall',
    merchant: 'Ramesh Tea Stall',
    timestamp: Date.now() - 1000 * 60 * 45, // 45 mins ago
    isMicroUpi: true,
  },
  {
    id: 'seed-2',
    type: 'expense',
    amount: 35,
    categoryId: 'commute',
    note: 'Auto to Metro Station',
    merchant: 'Auto Rickshaw UPI',
    timestamp: Date.now() - 1000 * 60 * 180, // 3 hours ago
    isMicroUpi: true,
  },
  {
    id: 'seed-3',
    type: 'expense',
    amount: 180,
    categoryId: 'food',
    note: 'Lunch Thali',
    merchant: 'Udupi Upahar',
    timestamp: Date.now() - 1000 * 60 * 300, // 5 hours ago
    isMicroUpi: false,
  },
  {
    id: 'seed-4',
    type: 'income',
    amount: 500,
    categoryId: 'income',
    note: 'Lunch share from Rahul',
    merchant: 'Rahul Sharma (UPI)',
    timestamp: Date.now() - 1000 * 60 * 60 * 20, // Yesterday
    isMicroUpi: false,
  },
  {
    id: 'seed-5',
    type: 'expense',
    amount: 85,
    categoryId: 'groceries',
    note: 'Curd & Bread',
    merchant: 'Blinkit',
    timestamp: Date.now() - 1000 * 60 * 60 * 26, // Yesterday
    isMicroUpi: true,
  },
];

export async function hasCompletedOnboarding(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(ONBOARDING_KEY);
    return val === 'true';
  } catch {
    return false;
  }
}

export async function setOnboardingCompleted(completed: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_KEY, completed ? 'true' : 'false');
  } catch (err) {
    console.error('Failed to save onboarding status', err);
  }
}

export function generateChipsFromHabits(habitIds: string[]): QuickChip[] {
  const selectedOptions = HABIT_OPTIONS.filter((h) => habitIds.includes(h.id));
  const newChips: QuickChip[] = [];

  // Take top chips from each selected habit
  selectedOptions.forEach((option) => {
    option.defaultChips.forEach((chip) => {
      if (newChips.length < 6 && !newChips.some((c) => c.label === chip.label)) {
        newChips.push(chip);
      }
    });
  });

  return newChips.length > 0 ? newChips : DEFAULT_QUICK_CHIPS;
}

export async function loadExpenses(): Promise<Expense[]> {
  try {
    const json = await AsyncStorage.getItem(EXPENSES_KEY);
    if (!json) {
      await saveExpenses(SEED_EXPENSES);
      return SEED_EXPENSES;
    }
    const raw: Expense[] = JSON.parse(json);
    let modified = false;

    // Auto-repair any stored records where credit messages were saved without type: 'income'
    const migrated: Expense[] = raw.map((item) => {
      const text = `${item.note || ''} ${item.merchant || ''} ${item.rawSms || ''}`.toLowerCase();
      const looksLikeIncome =
        item.categoryId === 'income' ||
        text.includes('credited') ||
        text.includes('credit') ||
        text.includes('refund') ||
        text.includes('received') ||
        text.includes('paid you');

      if (looksLikeIncome && item.type !== 'income') {
        modified = true;
        return {
          ...item,
          type: 'income' as TransactionType,
          categoryId: item.categoryId === 'other' ? 'income' : item.categoryId,
          isMicroUpi: false,
        };
      }

      if (!item.type) {
        modified = true;
        return {
          ...item,
          type: (looksLikeIncome ? 'income' : 'expense') as TransactionType,
          isMicroUpi: !looksLikeIncome && item.amount <= 100,
        };
      }

      return item;
    });

    if (modified) {
      await saveExpenses(migrated);
    }
    return migrated;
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
    const parsed = JSON.parse(json);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      reminderFrequency: parsed.reminderFrequency || '3x_daily',
    };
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

// Streak Engine
export async function loadStreak(): Promise<StreakData> {
  try {
    const json = await AsyncStorage.getItem(STREAK_KEY);
    if (!json) {
      return {
        currentStreak: 3,
        bestStreak: 3,
        lastActiveDate: getTodayString(),
        totalDaysTracked: 3,
      };
    }
    return JSON.parse(json);
  } catch (err) {
    return {
      currentStreak: 1,
      bestStreak: 1,
      lastActiveDate: getTodayString(),
      totalDaysTracked: 1,
    };
  }
}

export async function recordDailyActive(): Promise<StreakData> {
  try {
    const current = await loadStreak();
    const today = getTodayString();
    const yesterday = getYesterdayString();
    const dayBeforeYesterday = getDayBeforeYesterdayString();

    if (current.lastActiveDate === today) {
      return current;
    }

    let newStreak = current.currentStreak;

    if (current.lastActiveDate === yesterday) {
      newStreak += 1;
    } else if (current.lastActiveDate === dayBeforeYesterday) {
      newStreak += 1;
    } else {
      newStreak = 1;
    }

    const updated: StreakData = {
      currentStreak: newStreak,
      bestStreak: Math.max(current.bestStreak, newStreak),
      lastActiveDate: today,
      totalDaysTracked: current.totalDaysTracked + 1,
    };

    await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return {
      currentStreak: 1,
      bestStreak: 1,
      lastActiveDate: getTodayString(),
      totalDaysTracked: 1,
    };
  }
}

// Saved Impulses (Victory Bank)
export async function loadSavedImpulses(): Promise<SavedImpulse[]> {
  try {
    const json = await AsyncStorage.getItem(IMPULSES_KEY);
    if (!json) {
      const initial: SavedImpulse[] = [
        {
          id: 'imp-1',
          title: 'Skipped late night food delivery',
          amount: 280,
          timestamp: Date.now() - 1000 * 60 * 60 * 48,
        },
        {
          id: 'imp-2',
          title: 'Took Metro instead of Peak Cab',
          amount: 150,
          timestamp: Date.now() - 1000 * 60 * 60 * 24,
        },
      ];
      await AsyncStorage.setItem(IMPULSES_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(json);
  } catch {
    return [];
  }
}

export async function addSavedImpulse(title: string, amount: number): Promise<SavedImpulse[]> {
  try {
    const existing = await loadSavedImpulses();
    const newItem: SavedImpulse = {
      id: `imp-${Date.now()}`,
      title: title.trim(),
      amount,
      timestamp: Date.now(),
    };
    const updated = [newItem, ...existing];
    await AsyncStorage.setItem(IMPULSES_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function getTodayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getYesterdayString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getDayBeforeYesterdayString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 2);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function exportExpensesToCsv(expenses: Expense[]): string {
  const headers = ['ID', 'Date', 'Type', 'Amount', 'Category', 'Merchant', 'Note', 'IsMicroUpi'];
  const rows = expenses.map((exp) => [
    exp.id,
    new Date(exp.timestamp).toISOString(),
    exp.type === 'income' ? 'Income' : 'Expense',
    exp.amount.toString(),
    exp.categoryId,
    `"${(exp.merchant || '').replace(/"/g, '""')}"`,
    `"${(exp.note || '').replace(/"/g, '""')}"`,
    exp.isMicroUpi ? 'Yes' : 'No',
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
