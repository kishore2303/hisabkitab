import { HabitOption } from '../types/expense';

export const HABIT_OPTIONS: HabitOption[] = [
  {
    id: 'street_upi',
    title: 'Street UPI & Coffee',
    subtitle: 'Filter coffee, tea, tender coconut, local vendor QR payments (₹15–₹50)',
    icon: 'cafe',
    emoji: '☕',
    defaultChips: [
      {
        id: 'chip-coffee',
        label: 'Coffee / Tea',
        amount: 15,
        categoryId: 'food',
        icon: 'cafe',
      },
      {
        id: 'chip-coconut',
        label: 'Tender Coconut',
        amount: 50,
        categoryId: 'food',
        icon: 'leaf',
      },
    ],
  },
  {
    id: 'groceries',
    title: 'Groceries & Weekly Veggies',
    subtitle: 'Local vegetable shop, weekly veggies, milk packet, Blinkit & Zepto',
    icon: 'cart',
    emoji: '🥦',
    defaultChips: [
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
    ],
  },
  {
    id: 'commute',
    title: 'Daily Commute & Travel',
    subtitle: 'Auto rickshaw, Metro, Rapido bike, Uber/Ola, parking (₹20–₹100)',
    icon: 'car-sport',
    emoji: '🛺',
    defaultChips: [
      {
        id: 'chip-auto',
        label: 'Auto / Metro',
        amount: 35,
        categoryId: 'commute',
        icon: 'car-sport',
      },
      {
        id: 'chip-rapido',
        label: 'Rapido Bike',
        amount: 40,
        categoryId: 'commute',
        icon: 'bicycle',
      },
    ],
  },
  {
    id: 'food_delivery',
    title: 'Food Orders & Office Meals',
    subtitle: 'Swiggy, Zomato, tiffin, office meals, evening snacks & shakes',
    icon: 'fast-food',
    emoji: '🍛',
    defaultChips: [
      {
        id: 'chip-meals',
        label: 'Meals / Tiffin',
        amount: 150,
        categoryId: 'food',
        icon: 'fast-food',
      },
      {
        id: 'chip-snack',
        label: 'Evening Snacks / Juice',
        amount: 70,
        categoryId: 'food',
        icon: 'cafe',
      },
    ],
  },
  {
    id: 'online_shopping',
    title: 'Online Shopping Orders',
    subtitle: 'Amazon, Flipkart, Myntra, Ajio, quick electronics & essentials',
    icon: 'pricetag',
    emoji: '🛍️',
    defaultChips: [
      {
        id: 'chip-amazon',
        label: 'Amazon Order',
        amount: 499,
        categoryId: 'shopping',
        icon: 'pricetag',
      },
      {
        id: 'chip-misc-shop',
        label: 'Quick Shopping',
        amount: 250,
        categoryId: 'shopping',
        icon: 'shirt',
      },
    ],
  },
  {
    id: 'bills',
    title: 'UPI Recharges & Bills',
    subtitle: 'Jio/Airtel recharge, electricity, Bescom, broadband, subscriptions',
    icon: 'flash',
    emoji: '⚡',
    defaultChips: [
      {
        id: 'chip-recharge',
        label: 'Mobile Recharge',
        amount: 299,
        categoryId: 'bills',
        icon: 'flash',
      },
      {
        id: 'chip-bill',
        label: 'Utility Bill',
        amount: 450,
        categoryId: 'bills',
        icon: 'receipt',
      },
    ],
  },
];
