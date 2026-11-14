import { Category, QuickChip } from '../types/expense';

export const CATEGORIES: Record<string, Category> = {
  food: {
    id: 'food',
    name: 'Food & Chai',
    icon: 'cafe',
    color: '#F59E0B', // Amber
  },
  commute: {
    id: 'commute',
    name: 'Auto & Travel',
    icon: 'car-sport',
    color: '#3B82F6', // Blue
  },
  groceries: {
    id: 'groceries',
    name: 'Groceries',
    icon: 'cart',
    color: '#10B981', // Emerald
  },
  bills: {
    id: 'bills',
    name: 'Bills & Recharge',
    icon: 'flash',
    color: '#8B5CF6', // Purple
  },
  shopping: {
    id: 'shopping',
    name: 'Shopping',
    icon: 'pricetag',
    color: '#EC4899', // Pink
  },
  medical: {
    id: 'medical',
    name: 'Health & Meds',
    icon: 'medkit',
    color: '#EF4444', // Red
  },
  fun: {
    id: 'fun',
    name: 'Outing & Fun',
    icon: 'film',
    color: '#06B6D4', // Cyan
  },
  income: {
    id: 'income',
    name: 'Credit / Income',
    icon: 'wallet',
    color: '#10B981', // Green
  },
  other: {
    id: 'other',
    name: 'Others',
    icon: 'grid',
    color: '#64748B', // Slate
  },
};

export const DEFAULT_QUICK_CHIPS: QuickChip[] = [
  {
    id: 'chip-chai',
    label: 'Chai / Cutting',
    amount: 10,
    categoryId: 'food',
    icon: 'cafe',
  },
  {
    id: 'chip-auto',
    label: 'Auto / Metro',
    amount: 30,
    categoryId: 'commute',
    icon: 'car-sport',
  },
  {
    id: 'chip-snack',
    label: 'Snack / Coconut',
    amount: 50,
    categoryId: 'food',
    icon: 'fast-food',
  },
  {
    id: 'chip-kirana',
    label: 'Kirana / Milk',
    amount: 100,
    categoryId: 'groceries',
    icon: 'cart',
  },
];
