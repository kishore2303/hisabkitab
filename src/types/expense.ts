export type TransactionType = 'expense' | 'income';

export type CategoryId =
  | 'food'
  | 'commute'
  | 'groceries'
  | 'bills'
  | 'shopping'
  | 'medical'
  | 'fun'
  | 'income'
  | 'other';

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  color: string;
  isQuickPick?: boolean;
}

export interface Expense {
  id: string;
  type?: TransactionType; // 'expense' (debit/spent) or 'income' (credit/received). Default 'expense'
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

export interface UserSettings {
  currencySymbol: string;
  currencyCode: string;
  monthlyBudget: number;
  dailyMicroBudget: number;
  enableHaptics: boolean;
  theme: 'dark' | 'light';
}
