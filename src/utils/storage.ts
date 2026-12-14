import AsyncStorage from '@react-native-async-storage/async-storage';
import { Category, Expense, QuickChip, SavedImpulse, StreakData, TransactionType, UserSettings } from '../types/expense';
import { DEFAULT_QUICK_CHIPS } from '../constants/categories';
import { HABIT_OPTIONS } from '../constants/habits';

const EXPENSES_KEY = '@hisabkitab_expenses_v2';
const EXPENSES_BACKUP_KEY = '@hisabkitab_expenses_backup_v2';
const SETTINGS_KEY = '@hisabkitab_settings_v2';
const CHIPS_KEY = '@hisabkitab_chips_v2';
const STREAK_KEY = '@hisabkitab_streak_v2';
const IMPULSES_KEY = '@hisabkitab_saved_impulses_v2';
const ONBOARDING_KEY = '@hisabkitab_onboarding_completed_v2';
const CUSTOM_CATEGORIES_KEY = '@hisabkitab_custom_categories_v1';
const MERCHANT_RULES_KEY = '@hisabkitab_merchant_rules_v1';

// Legacy keys for cleanup migration
const LEGACY_EXPENSES_KEY = '@paisa_expenses_v1';
const LEGACY_IMPULSES_KEY = '@paisa_saved_impulses_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  currencySymbol: '₹',
  currencyCode: 'INR',
  monthlyBudget: 25000,
  dailyMicroBudget: 300,
  enableHaptics: true,
  theme: 'dark',
  reminderFrequency: '3x_daily',
};

const SEED_EXPENSES: Expense[] = [];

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
    let json = await AsyncStorage.getItem(EXPENSES_KEY);
    if (!json) {
      // Attempt recovery from rolling backup before checking legacy key
      const backupJson = await AsyncStorage.getItem(EXPENSES_BACKUP_KEY);
      if (backupJson) {
        try {
          const backupItems: Expense[] = JSON.parse(backupJson);
          if (Array.isArray(backupItems) && backupItems.length > 0) {
            await AsyncStorage.setItem(EXPENSES_KEY, backupJson);
            json = backupJson;
          }
        } catch {}
      }
    }

    if (!json) {
      // Check if user had legacy expenses from prior version, migrating only user-created items
      const legacyJson = await AsyncStorage.getItem(LEGACY_EXPENSES_KEY);
      if (legacyJson) {
        try {
          const legacyItems: Expense[] = JSON.parse(legacyJson);
          const userOnly = legacyItems.filter((item) => !item.id.startsWith('seed-'));
          await saveExpenses(userOnly, { allowEmpty: true });
          await AsyncStorage.removeItem(LEGACY_EXPENSES_KEY).catch(() => {});
          return userOnly;
        } catch {
          await AsyncStorage.removeItem(LEGACY_EXPENSES_KEY).catch(() => {});
        }
      }
      return [];
    }

    let raw: Expense[];
    try {
      raw = JSON.parse(json);
      if (!Array.isArray(raw)) throw new Error('Corrupted expenses payload');
    } catch (parseErr) {
      // Primary key corrupted — recover from rolling backup if available
      const backupJson = await AsyncStorage.getItem(EXPENSES_BACKUP_KEY);
      if (backupJson) {
        try {
          const backupItems: Expense[] = JSON.parse(backupJson);
          if (Array.isArray(backupItems)) {
            await AsyncStorage.setItem(EXPENSES_KEY, backupJson);
            raw = backupItems;
          } else {
            throw parseErr;
          }
        } catch {
          throw parseErr;
        }
      } else {
        throw parseErr;
      }
    }

    // Clean out any legacy mock seed data so users don't see fake expenses or ₹500 credits
    const nonSeed = raw.filter((item) => !item.id.startsWith('seed-'));
    if (nonSeed.length !== raw.length) {
      await saveExpenses(nonSeed);
      return nonSeed;
    }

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

// Serialize all expense writes to prevent concurrent overwrites
let expensesWriteQueue: Promise<void> = Promise.resolve();

export async function saveExpenses(
  expenses: Expense[],
  options: { allowEmpty?: boolean } = {}
): Promise<void> {
  const { allowEmpty = false } = options;

  const task = expensesWriteQueue.then(async () => {
    try {
      if (expenses.length === 0 && !allowEmpty) {
        const existing = await AsyncStorage.getItem(EXPENSES_KEY);
        if (existing) {
          try {
            const parsed = JSON.parse(existing);
            if (Array.isArray(parsed) && parsed.length > 0) {
              console.warn(
                'Blocked accidental empty saveExpenses([]) over non-empty storage'
              );
              return;
            }
          } catch {}
        }
      }

      const serialized = JSON.stringify(expenses);
      await AsyncStorage.setItem(EXPENSES_KEY, serialized);
      if (expenses.length > 0) {
        await AsyncStorage.setItem(EXPENSES_BACKUP_KEY, serialized);
      }
    } catch (err) {
      console.error('Failed to save expenses', err);
    }
  });

  expensesWriteQueue = task.catch(() => {});
  return task;
}

export async function clearAllStoredData(): Promise<void> {
  await saveExpenses([], { allowEmpty: true });
  try {
    await AsyncStorage.multiRemove([
      EXPENSES_BACKUP_KEY,
      CUSTOM_CATEGORIES_KEY,
      MERCHANT_RULES_KEY,
    ]);
  } catch (err) {
    console.warn('Failed to clear secondary storage keys', err);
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
        currentStreak: 1,
        bestStreak: 1,
        lastActiveDate: getTodayString(),
        totalDaysTracked: 1,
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
      await AsyncStorage.removeItem(LEGACY_IMPULSES_KEY).catch(() => {});
      await AsyncStorage.setItem(IMPULSES_KEY, JSON.stringify([]));
      return [];
    }
    const raw: SavedImpulse[] = JSON.parse(json);
    const cleaned = raw.filter(
      (item) => !item.id.startsWith('imp-1') && !item.id.startsWith('imp-2')
    );
    if (cleaned.length !== raw.length) {
      await AsyncStorage.setItem(IMPULSES_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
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

export async function loadCustomCategories(): Promise<Category[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCustomCategories(categories: Category[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(categories));
  } catch (err) {
    console.warn('Failed to save custom categories', err);
  }
}

export async function loadMerchantRules(): Promise<Record<string, { categoryId: string; merchantLabel?: string; updatedAt: number }>> {
  try {
    const raw = await AsyncStorage.getItem(MERCHANT_RULES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveMerchantRules(
  rules: Record<string, { categoryId: string; merchantLabel?: string; updatedAt: number }>
): Promise<void> {
  try {
    await AsyncStorage.setItem(MERCHANT_RULES_KEY, JSON.stringify(rules));
  } catch (err) {
    console.warn('Failed to save merchant rules', err);
  }
}
