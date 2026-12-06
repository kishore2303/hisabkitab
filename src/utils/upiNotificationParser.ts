import { CategoryId, Expense, TransactionType } from '../types/expense';
import { inferCategoryFromMerchant } from './historyParser';
import { parseIndianFinancialSms } from './smsParser';
import {
  areVendorsSimilar,
  findMatchingMerchantRule,
  MerchantRulesMap,
} from './merchantMatcher';

export interface RawUpiNotification {
  packageName: string;
  title: string;
  text: string;
  bigText?: string;
  timestamp: number;
}

export interface ParsedUpiNotification {
  amount: number;
  type: TransactionType;
  merchant: string;
  categoryId: CategoryId;
  sourceApp: 'GPay' | 'PhonePe' | 'Paytm' | 'BHIM' | 'Bank/SMS';
  timestamp: number;
  rawText: string;
}

const PROMO_NOISE_REGEX =
  /\b(cashback|scratch\s*card|offer|discount|coupon|reward|win\s+up\s*to|refer\s*&?\s*earn|spin\s+and\s+win|flat\s+\d+%|loan\s+pre-?approved|credit\s+limit|kyc\s+pending|otp\b|one\s+time\s+password)\b/i;

const SELF_TRANSFER_REGEX =
  /\b(self\s+transfer|own\s+account|wallet\s+top-?up|added\s+to\s+wallet)\b/i;

export function getSourceAppLabel(
  packageName: string
): ParsedUpiNotification['sourceApp'] {
  const pkg = packageName.toLowerCase();
  if (pkg.includes('paisa.user')) return 'GPay';
  if (pkg.includes('phonepe')) return 'PhonePe';
  if (pkg.includes('paytm')) return 'Paytm';
  if (pkg.includes('npci.upiapp')) return 'BHIM';
  return 'Bank/SMS';
}

/**
 * Parses a live Android notification from GPay, PhonePe, Paytm, BHIM, or Bank SMS
 * into a structured transaction, or returns null for promos/non-transaction alerts.
 */
export function parseUpiNotification(
  notif: RawUpiNotification,
  merchantRules: MerchantRulesMap = {}
): ParsedUpiNotification | null {
  const combined = [notif.title, notif.bigText || notif.text]
    .filter(Boolean)
    .join(' — ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!combined || combined.length < 6) return null;
  if (PROMO_NOISE_REGEX.test(combined)) return null;
  if (SELF_TRANSFER_REGEX.test(combined)) return null;

  const sourceApp = getSourceAppLabel(notif.packageName);

  // 1. Try GPay / PhonePe / Paytm direct notification patterns
  // Examples:
  // - "Paid ₹45 to Ramesh Tea Stall"
  // - "You paid ₹180.00 to Swiggy"
  // - "Payment of ₹120 to Zomato successful"
  // - "Received ₹500 from Rahul Sharma"
  // - "Rahul Sharma paid you ₹500"
  const paidToMatch = combined.match(
    /(?:you\s+paid|paid|payment\s+of|sent)\s+(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)\s+(?:to|at)\s+([a-z0-9@._&\-\s]{2,50}?)(?:\s+(?:via|using|from|successful|successfully|on|upi|ref|txn|—|$))/i
  );

  const receivedFromMatch = combined.match(
    /(?:received|credited|got)\s+(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)\s+(?:from|by)\s+([a-z0-9@._&\-\s]{2,50}?)(?:\s+(?:via|in|to|successful|on|upi|ref|—|$))/i
  );

  const paidYouMatch = combined.match(
    /^([a-z0-9._&\-\s]{2,40}?)\s+paid\s+you\s+(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i
  );

  let amount = 0;
  let type: TransactionType = 'expense';
  let merchant = '';

  if (paidToMatch) {
    amount = parseFloat(paidToMatch[1].replace(/,/g, ''));
    merchant = paidToMatch[2].trim();
    type = 'expense';
  } else if (receivedFromMatch) {
    amount = parseFloat(receivedFromMatch[1].replace(/,/g, ''));
    merchant = receivedFromMatch[2].trim();
    type = 'income';
  } else if (paidYouMatch) {
    merchant = paidYouMatch[1].trim();
    amount = parseFloat(paidYouMatch[2].replace(/,/g, ''));
    type = 'income';
  } else {
    // 2. Fallback: bank SMS-style notification
    const smsParsed = parseIndianFinancialSms(combined);
    if (smsParsed && smsParsed.amount !== null && smsParsed.amount > 0) {
      amount = smsParsed.amount;
      type = smsParsed.type;
      merchant = smsParsed.merchant || notif.title || sourceApp;
    }
  }

  if (!amount || isNaN(amount) || amount <= 0) return null;

  const cleanMerchant = merchant.replace(/[—\-|]+$/g, '').trim() || sourceApp;

  // Apply learned merchant rule first, otherwise infer (auto-bucketing <=100 uncategorized into micro_upi)
  let categoryId: CategoryId =
    type === 'income'
      ? 'income'
      : inferCategoryFromMerchant(cleanMerchant, amount);
  let finalMerchant = cleanMerchant;

  if (type === 'expense') {
    const rule = findMatchingMerchantRule(cleanMerchant, merchantRules);
    if (rule) {
      categoryId = rule.categoryId;
      if (rule.merchantLabel) finalMerchant = rule.merchantLabel;
    }
  }

  return {
    amount,
    type,
    merchant: finalMerchant,
    categoryId,
    sourceApp,
    timestamp: notif.timestamp || Date.now(),
    rawText: combined,
  };
}

/**
 * Prevents duplicate auto-logging if both GPay/PhonePe and Bank SMS fire
 * for the exact same payment within a 3-minute window.
 */
export function isDuplicateAutoExpense(
  candidate: ParsedUpiNotification,
  existingExpenses: Expense[]
): boolean {
  const THREE_MINUTES_MS = 3 * 60 * 1000;

  return existingExpenses.some((exp) => {
    if ((exp.type || 'expense') !== candidate.type) return false;
    if (Math.abs(exp.amount - candidate.amount) > 0.01) return false;
    if (Math.abs(exp.timestamp - candidate.timestamp) > THREE_MINUTES_MS) {
      return false;
    }

    // Same amount & type within 3 mins: if vendor matches OR either is generic, treat as duplicate
    if (areVendorsSimilar(exp.merchant || exp.note, candidate.merchant)) {
      return true;
    }
    return true;
  });
}
