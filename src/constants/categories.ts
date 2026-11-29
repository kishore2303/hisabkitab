import { Category, QuickChip } from '../types/expense';

export const CATEGORIES: Record<string, Category> = {
  food: {
    id: 'food',
    name: 'Food & Coffee',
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
    name: 'Groceries & Veggies',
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
  investment: {
    id: 'investment',
    name: 'Investments & Gold',
    icon: 'trending-up',
    color: '#6366F1', // Indigo
  },
  micro_upi: {
    id: 'micro_upi',
    name: 'Micro-UPI (≤₹100)',
    icon: 'flash',
    color: '#F97316', // Orange
  },
  income: {
    id: 'income',
    name: 'Refund / Inflow',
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

export function getAllCategoriesMap(
  customCategories: Category[] = []
): Record<string, Category> {
  if (!customCategories || customCategories.length === 0) return CATEGORIES;
  const merged: Record<string, Category> = { ...CATEGORIES };
  customCategories.forEach((c) => {
    merged[c.id] = c;
  });
  return merged;
}

export function getCategoryInfo(
  categoryId: string,
  customCategories: Category[] = []
): Category {
  const custom = customCategories.find((c) => c.id === categoryId);
  if (custom) return custom;
  return CATEGORIES[categoryId] || CATEGORIES.other;
}

export const DEFAULT_QUICK_CHIPS: QuickChip[] = [
  {
    id: 'chip-coffee',
    label: 'Coffee / Tea',
    amount: 15,
    categoryId: 'food',
    icon: 'cafe',
  },
  {
    id: 'chip-auto',
    label: 'Auto / Metro',
    amount: 35,
    categoryId: 'commute',
    icon: 'car-sport',
  },
  {
    id: 'chip-veggies',
    label: 'Weekly Veggies',
    amount: 250,
    categoryId: 'groceries',
    icon: 'nutrition',
  },
  {
    id: 'chip-milk',
    label: 'Milk Packet',
    amount: 35,
    categoryId: 'groceries',
    icon: 'basket',
  },
  {
    id: 'chip-coconut',
    label: 'Tender Coconut',
    amount: 50,
    categoryId: 'food',
    icon: 'leaf',
  },
  {
    id: 'chip-blinkit',
    label: 'Blinkit / Zepto',
    amount: 120,
    categoryId: 'groceries',
    icon: 'cart',
  },
];
