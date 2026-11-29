export type TransactionType = 'expense' | 'income';

export type BuiltInCategoryId =
  | 'food'
  | 'commute'
  | 'groceries'
  | 'bills'
  | 'shopping'
  | 'medical'
  | 'fun'
  | 'investment'
  | 'micro_upi'
  | 'income'
  | 'other';

export type CategoryId = BuiltInCategoryId | (string & {});

export type HabitProfileId =
  | 'street_upi'
  | 'commute'
  | 'groceries'
  | 'food_delivery'
  | 'online_shopping'
  | 'bills';

export interface HabitOption {
  id: HabitProfileId;
  title: string;
  subtitle: string;
  icon: string;
  emoji: string;
  defaultChips: QuickChip[];
}

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  color: string;
  isQuickPick?: boolean;
}

export interface Expense {
  id: string;
  type?: TransactionType; // 'expense' or 'income'. Default 'expense'
  amount: number;
  categoryId: CategoryId;
  note: string;
  timestamp: number; // Unix timestamp ms
  isMicroUpi?: boolean; // Amount <= ₹100
  merchant?: string;
  rawSms?: string;
}

export interface QuickChip {
  id: string;
  label: string;
  amount: number;
  categoryId: CategoryId;
  icon: string;
}

export type TimeFilter = 'today' | 'week' | 'month' | 'all';

export type ReminderFrequency = '3x_daily' | 'evening_only' | 'off';

export interface UserSettings {
  currencySymbol: string;
  currencyCode: string;
  monthlyBudget: number;
  dailyMicroBudget: number;
  enableHaptics: boolean;
  theme: 'dark' | 'light';
  reminderFrequency: ReminderFrequency;
}

export interface StreakData {
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string; // 'YYYY-MM-DD'
  totalDaysTracked: number;
}

export interface SavedImpulse {
  id: string;
  title: string;
  amount: number;
  timestamp: number;
}
