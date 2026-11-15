import { HabitOption } from '../types/expense';

export const HABIT_OPTIONS: HabitOption[] = [
  {
    id: 'street_upi',
    title: 'Street UPI & Chai',
    subtitle: 'Chai, cutting, tender coconut, street vendor QR codes (₹10–₹50)',
    icon: 'cafe',
    emoji: '☕',
    defaultChips: [
      {
        id: 'chip-chai',
        label: 'Chai / Cutting',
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
    id: 'groceries',
    title: '10-Min Groceries & Kirana',
    subtitle: 'Blinkit, Zepto, Instamart, daily milk, bread, local vegetables',
    icon: 'cart',
    emoji: '🛵',
    defaultChips: [
      {
        id: 'chip-blinkit',
        label: 'Blinkit / Zepto',
        amount: 90,
        categoryId: 'groceries',
        icon: 'cart',
      },
      {
        id: 'chip-milk',
        label: 'Daily Milk Pouch',
        amount: 35,
        categoryId: 'groceries',
        icon: 'basket',
      },
    ],
  },
  {
    id: 'food_delivery',
    title: 'Food Orders & Office Lunch',
    subtitle: 'Swiggy, Zomato, cafeteria lunch, evening snacks, cafe coffee',
    icon: 'fast-food',
    emoji: '🍔',
    defaultChips: [
      {
        id: 'chip-lunch',
        label: 'Lunch Thali / Meal',
        amount: 160,
        categoryId: 'food',
        icon: 'fast-food',
      },
      {
        id: 'chip-coffee',
        label: 'Cold Coffee / Shake',
        amount: 80,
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
