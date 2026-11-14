# Paisa — Frictionless UPI & Expense Tracker

A modern, offline-first mobile expense tracker designed for iOS and Android, built specifically to eliminate expense tracking fatigue in micro-payment and UPI-heavy economies.

---

## 💡 Why Paisa?

Most expense tracking apps fail because logging everyday micro-expenses (like a ₹10 cutting chai, ₹30 auto ride, or ₹40 coconut water) takes 5 to 6 taps. Users get tired of typing and abandon the app within two weeks. On top of that, popular apps lock basic features behind \$50–\$100/year subscription paywalls.

**Paisa solves this through:**
1. **1-Tap UPI Speed Dial**: Pre-configured chips (`Chai ₹10`, `Auto ₹30`, `Snacks ₹50`, `Kirana ₹100`) that record transactions in under 1 second with tactile haptic feedback.
2. **Smart UPI SMS Parser**: Paste any debit SMS or notification from SBI, HDFC, ICICI, GPay, or PhonePe—Paisa automatically extracts the amount, merchant, and category.
3. **The Chai & Auto Index**: Visualizes how much of your total spending goes into small sub-₹100 micro-transactions (e.g., *"You spent ₹540 on micro-UPI payments—that's 36 cups of chai!"*).
4. **Dynamic "Safe to Spend Today"**: Calculates your exact daily runway based on remaining monthly budget and days left in the month.
5. **100% Free & Offline-First**: No signup, no accounts, no subscriptions, and zero tracking. All data is saved securely on your device with 1-click CSV export.

---

## 📱 How to Run the App

### Prerequisites
Make sure you have Node.js (v18+) installed.

### 1. Start the Development Server
```bash
cd paisa
npm start
```

### 2. Run on Physical Devices (iOS / Android)
1. Install **Expo Go** from the Apple App Store or Google Play Store on your phone.
2. Scan the QR code displayed in your terminal using:
   - **iOS**: Default Camera app.
   - **Android**: Expo Go app.

### 3. Run in Desktop Web Browser
```bash
npm run web
```

---

## 🏗️ Architecture

```
paisa/
├── App.tsx                      # Root component, state management, toast & navigation
├── src/
│   ├── types/
│   │   └── expense.ts           # TypeScript interfaces for Expense, Category, Settings
│   ├── constants/
│   │   ├── categories.ts        # Categories with icons & colors + default quick chips
│   │   └── theme.ts             # Dark Slate & Light tokenized design system
│   ├── utils/
│   │   ├── storage.ts           # Offline AsyncStorage persistence & CSV export
│   │   ├── smsParser.ts         # Intelligent regex parser for Indian bank & UPI SMS
│   │   └── formatters.ts        # INR currency formatting (Lakhs/Crores) & dates
│   └── components/
│       ├── Header.tsx           # App bar with quick SMS paste & settings triggers
│       ├── SafeToSpendCard.tsx  # Daily budget pacing & micro-spending indicator
│       ├── QuickDialBar.tsx     # 1-tap micro-transaction buttons
│       ├── QuickAddModal.tsx    # Rapid calculator numpad with category selector
│       ├── SmartPasteModal.tsx  # UPI SMS text reader & 1-tap confirmation
│       ├── ExpenseList.tsx      # Grouped transactions list with swipe/tap delete
│       ├── InsightsModal.tsx    # "The Chai Index" & micro-spending breakdown
│       └── SettingsModal.tsx    # Budget limits, currency picker, and CSV export
```

---

## 🔒 Privacy Guarantee
Paisa does not connect to any third-party analytics, ads, or tracking servers. Your financial data stays entirely on your phone.
