# Privacy Policy for HisabKitab

**Effective Date:** December 6, 2026  
**Developer:** Kishore (`com.kishore2303.paisa` / `com.kishore2303.hisabkitab`)

HisabKitab is built as a **100% privacy-first, offline-capable** personal expense tracker. We do not operate backend servers, user accounts, cloud sync, advertising SDKs, or third-party analytics trackers.

## 1. Data Stored on Your Device
All expenses, custom categories, quick-dial chips, vendor categorization rules, and settings are stored **locally on your device** using AsyncStorage. You can export your data to CSV or permanently erase all data at any time from **Settings**.

## 2. Notification Access (Optional Auto-Capture)
If you optionally enable **Live GPay / PhonePe Auto-Capture** on Android:
- HisabKitab uses Android's `NotificationListenerService` **only** to detect payment alerts from trusted UPI/payment and SMS apps (`Google Pay`, `PhonePe`, `Paytm`, `BHIM`, `CRED`, `Amazon Pay`, and device SMS apps).
- Notifications from all other apps (chats, social media, emails, etc.) are ignored immediately.
- Notification text is parsed **entirely on-device** to extract the transaction amount, merchant, and type. It is **never** uploaded, shared, or transmitted off your device.

## 3. Photos, Camera & PDF Statements
- **Photos / Camera:** Used solely when you choose to scan a receipt or UPI history screenshot using on-device OCR (ML Kit).
- **PDF / Shared Files:** Used solely when you select or share a bank/UPI statement PDF to import transactions locally on your device.

## 4. Contact
If you have any questions about this Privacy Policy, please open an issue at:  
https://github.com/kishore2303/hisabkitab/issues
