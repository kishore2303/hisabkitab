import { CategoryId, TransactionType } from '../types/expense';

export interface ParsedHistoryItem {
  id: string;
  merchant: string;
  amount: number;
  type: TransactionType;
  categoryId: CategoryId;
  dateText?: string;
  isMicroUpi: boolean;
  selected: boolean;
}

const MONTH_NAMES =
  'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december';

// Noise lines commonly present in UPI transaction history screenshots to discard
const NOISE_WORDS = [
  'transactions',
  'transaction history',
  'history',
  'balance & history',
  'payments history',
  'payment history',
  'recent transactions',
  'all transactions',
  'completed',
  'successful',
  'success',
  'pending',
  'failed',
  'debited from',
  'credited to',
  'debited by',
  'debited',
  'credited by',
  'credited',
  'amount',
  'amount:',
  'paid',
  'paid:',
  'upi id',
  'upi transaction id',
  'google transaction id',
  'utr',
  'bank ref',
  'ref no',
  'search',
  'search transactions',
  'filter',
  'filters',
  'view balance',
  'check balance',
  'help',
  'repeat',
  'share',
  'split with friends',
  'split an expense',
  'view details',
  'share receipt',
  'repeat payment',
  'home',
  'alerts',
];

// Bank names that represent user's payment source, NOT the merchant
const BANK_NAMES = [
  'state bank of india',
  'sbi',
  'hdfc bank',
  'hdfc',
  'icici bank',
  'icici',
  'axis bank',
  'axis',
  'kotak mahindra',
  'kotak bank',
  'kotak',
  'bank of baroda',
  'bob',
  'punjab national bank',
  'pnb',
  'canara bank',
  'canara',
  'union bank of india',
  'union bank',
  'idfc first bank',
  'idfc bank',
  'idfc',
  'indusind bank',
  'indusind',
  'paytm payments bank',
  'airtel payments bank',
  'federal bank',
  'yes bank',
  'bank account',
  'savings account',
];

/**
 * Checks whether a line represents a date, timestamp, or calendar line
 */
function isDateOrTimeLine(line: string): boolean {
  const l = line.toLowerCase().trim();
  const dateRegex = new RegExp(`\\b(${MONTH_NAMES})\\b`, 'i');
  if (dateRegex.test(l)) return true;

  // Relative dates: "today", "yesterday", "13 hours ago", "1 day ago", "5 mins ago", "just now"
  if (l.includes('today') || l.includes('yesterday') || l.includes('just now')) return true;
  if (/\b\d+\s*(?:hours?|days?|mins?|minutes?|secs?|seconds?|weeks?|months?)\s*ago\b/i.test(l)) return true;

  // Clock time: "11:20 am", "10:15 pm", "11:20:45", "11:20"
  if (/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?\b/i.test(l)) return true;

  // Slash or hyphen dates e.g. 14/11/2026 or 14-11-2026
  if (/\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/.test(l)) return true;

  return false;
}

/**
 * Checks whether a line represents bank account details or payment methods
 */
function isBankOrAccountLine(line: string): boolean {
  const l = line.toLowerCase().trim();
  if (BANK_NAMES.some((b) => l.includes(b))) return true;
  if (l.includes('debited from') || l.includes('credited to')) return true;
  if (/^(a\/c|ac|account|card)\b/i.test(l)) return true;
  if (/\b(a\/c|ac|account|card)\s*(no\.?|ending|number)?\s*[\d•\*x\-]+/i.test(l)) return true;
  if (/[•\*xX]/.test(line) && /\d+/.test(line)) return true;
  if (/\b\d{10,18}\b/.test(l)) return true;
  return false;
}

/**
 * Checks whether a line represents an account balance, promotional banner, or non-transaction text
 */
function isBalanceOrPromoLine(line: string): boolean {
  const l = line.toLowerCase().trim();
  return (
    l.includes('balance') ||
    l.includes('a/c bal') ||
    l.includes('ac bal') ||
    l.includes('wallet bal') ||
    l.includes('available bal') ||
    l.includes('earn') ||
    l.includes('cashback up to') ||
    l.includes('win up to') ||
    l.includes('invite') ||
    l.includes('refer') ||
    l.includes('scratch card') ||
    l.includes('flat ₹') ||
    l.includes('flat rs') ||
    l.includes('flat off') ||
    l.includes('save up to') ||
    l.includes('recharge bill') ||
    l.includes('loan offer') ||
    l.includes('pre-approved') ||
    l.includes('credit score') ||
    l.includes('demo key') ||
    l.includes('ocr.space')
  );
}

/**
 * Checks whether a line is a status line, noise word, or reference ID
 */
function isNoiseOrStatusLine(line: string): boolean {
  const l = line.toLowerCase().trim();
  if (l.length < 2) return true;

  if (NOISE_WORDS.some((nw) => l === nw)) return true;

  // Single prefixes that are alone on their line
  const strippedPrefix = l
    .replace(/^(paid to:?|payment to:?|transferred to:?|transfer to:?|sent to:?|received from:?|amount:?|amount|debited by|debited|credited by|credited|from|to)\s*/i, '')
    .trim();
  if (strippedPrefix.length === 0) return true;

  // Metadata, reference IDs, and battery/network strings
  if (/\b(order|ref|utr|google transaction|upi ref|txn id|ref no)\b/i.test(l)) return true;
  if (l === 'completed' || l === 'successful' || l === 'failed' || l === 'pending') return true;
  if (l.includes('%') || l.includes('kb/s') || l.includes('mb/s')) return true;
  if (/^[a-z]?\s*ill\s*0?100/i.test(l)) return true; // Status bar battery/signal e.g. "A Ill 0100"

  return false;
}

/**
 * Checks whether a line is noise or account detail that should not be used as the merchant name
 */
function isIgnoredMerchantLine(line: string): boolean {
  return (
    isNoiseOrStatusLine(line) ||
    isBankOrAccountLine(line) ||
    isBalanceOrPromoLine(line) ||
    isDateOrTimeLine(line) ||
    extractAmountFromLine(line) !== null
  );
}

/**
 * Infer the expense category from merchant / description keywords
 */
export function inferCategoryFromMerchant(merchant: string): CategoryId {
  const m = merchant.toLowerCase();

  // Commute & Travel
  if (
    m.includes('auto') ||
    m.includes('rickshaw') ||
    m.includes('rapido') ||
    m.includes('uber') ||
    m.includes('ola') ||
    m.includes('metro') ||
    m.includes('petrol') ||
    m.includes('fuel') ||
    m.includes('diesel') ||
    m.includes('parking') ||
    m.includes('toll') ||
    m.includes('irctc') ||
    m.includes('rail') ||
    m.includes('bus')
  ) {
    return 'commute';
  }

  // Groceries & Daily Essentials
  if (
    m.includes('veggie') ||
    m.includes('vegetable') ||
    m.includes('sabzi') ||
    m.includes('mandi') ||
    m.includes('fruit') ||
    m.includes('milk') ||
    m.includes('dairy') ||
    m.includes('curd') ||
    m.includes('paneer') ||
    m.includes('nandini') ||
    m.includes('amul') ||
    m.includes('heritage') ||
    m.includes('kirana') ||
    m.includes('grocery') ||
    m.includes('supermarket') ||
    m.includes('mart') ||
    m.includes('store') ||
    m.includes('blinkit') ||
    m.includes('zepto') ||
    m.includes('instamart') ||
    m.includes('dmart') ||
    m.includes('ratnadeep')
  ) {
    return 'groceries';
  }

  // Food & Coffee / Eating Out
  if (
    m.includes('chai') ||
    m.includes('tea') ||
    m.includes('coffee') ||
    m.includes('cafe') ||
    m.includes('stall') ||
    m.includes('tiffin') ||
    m.includes('dhaba') ||
    m.includes('hotel') ||
    m.includes('restaurant') ||
    m.includes('biryani') ||
    m.includes('bakery') ||
    m.includes('bakes') ||
    m.includes('udupi') ||
    m.includes('mess') ||
    m.includes('swiggy') ||
    m.includes('zomato') ||
    m.includes('canteen') ||
    m.includes('juice') ||
    m.includes('snack') ||
    m.includes('darshini') ||
    m.includes('bhavan') ||
    m.includes('sweets')
  ) {
    return 'food';
  }

  // Bills & Utilities
  if (
    m.includes('bescom') ||
    m.includes('tssouthern') ||
    m.includes('electricity') ||
    m.includes('power') ||
    m.includes('gas') ||
    m.includes('water') ||
    m.includes('airtel') ||
    m.includes('jio') ||
    m.includes('vi') ||
    m.includes('vodafone') ||
    m.includes('recharge') ||
    m.includes('broadband') ||
    m.includes('act fiber') ||
    m.includes('tatasky') ||
    m.includes('dth')
  ) {
    return 'bills';
  }

  // Shopping & Retail
  if (
    m.includes('amazon') ||
    m.includes('flipkart') ||
    m.includes('myntra') ||
    m.includes('meesho') ||
    m.includes('cloth') ||
    m.includes('apparel') ||
    m.includes('trends') ||
    m.includes('zudio') ||
    m.includes('max') ||
    m.includes('decathlon') ||
    m.includes('footwear') ||
    m.includes('mall')
  ) {
    return 'shopping';
  }

  // Health & Medical
  if (
    m.includes('pharma') ||
    m.includes('medical') ||
    m.includes('meds') ||
    m.includes('chemist') ||
    m.includes('apollo') ||
    m.includes('1mg') ||
    m.includes('netmeds') ||
    m.includes('clinic') ||
    m.includes('hospital') ||
    m.includes('doctor') ||
    m.includes('diagnostic')
  ) {
    return 'medical';
  }

  // Entertainment & Fun
  if (
    m.includes('cinema') ||
    m.includes('movie') ||
    m.includes('pvr') ||
    m.includes('inox') ||
    m.includes('bookmyshow') ||
    m.includes('pub') ||
    m.includes('brewery') ||
    m.includes('bar')
  ) {
    return 'fun';
  }

  // Inflow / Refunds
  if (
    m.includes('refund') ||
    m.includes('cashback') ||
    m.includes('reward') ||
    m.includes('received from')
  ) {
    return 'income';
  }

  return 'other';
}

function cleanMerchantName(raw: string): string {
  let cleaned = raw
    .replace(/^(paid to:?|payment to:?|sent to:?|money sent to:?|transferred to:?|transfer to:?|to:?|amount:?|amount|debited by|debited)\s+/i, '')
    .replace(/^(received from:?|money received from:?|refund from:?|cashback from:?|from:?|credited by|credited)\s+/i, '')
    .replace(/^to:\s*/i, '')
    .replace(/^[•\-\*\>]\s*/, '')
    .trim();

  // Strip trailing bank/payment info e.g. "Swiggy • ICICI Bank - 1234"
  cleaned = cleaned.replace(/\s*[•\-–]\s*(icici|hdfc|sbi|axis|bank|account|debited).*$/i, '').trim();

  // If contains a date or debited from, chop off everything from that point onwards
  const splitIdx = cleaned.search(/\s+(?:debited|credited|from|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|today|yesterday|\d+\s*(?:hours?|days?|mins?)\s*ago)\b/i);
  if (splitIdx > 2) {
    cleaned = cleaned.substring(0, splitIdx).trim();
  }

  // Strip @upi or UPI ID handles
  cleaned = cleaned.replace(/@\w+$/i, '').trim();

  // Strip any trailing amount or currency pattern (including OCR symbols and slash notation)
  cleaned = cleaned
    .replace(/[\+\-–]?\s*(?:[₹\?]|Rs\.?|INR|[\*\'\"\`F;~·•\.])?\s*[0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?(?:\/\-)?$/gi, '')
    .trim();

  // Capitalize neatly
  if (cleaned.length > 0) {
    return cleaned
      .split(/\s+/)
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
      .join(' ');
  }

  return 'Local Vendor';
}

/**
 * Super-resilient amount extractor: handles Indian Rupee formatting, OCR variations,
 * 'Amount: X', 'X/-', same-line 'Paid to Merchant X', and standalone numbers.
 */
function extractAmountFromLine(line: string): { amount: number; isIncome: boolean } | null {
  const l = line.toLowerCase().trim();

  // Hard exclusions
  if (isBalanceOrPromoLine(l)) return null;
  if (/\b(order|ref|utr|google transaction id|ref no)\b/i.test(l)) return null;
  if (l.includes('%') || l.includes('kb/s') || l.includes('mb/s')) return null;
  if (/^[a-z]?\s*ill\s*0?100/i.test(l)) return null; // Status bar battery/signal e.g. "A Ill 0100"

  // Pattern 1: Explicit Rupee Symbol ₹, Rs., INR, or common OCR misreads (?, *, ', ", `, F, ;, ~, ·, •, .)
  // e.g. "₹15", "₹ 240.50", "Rs 50", "Rs.100", "INR 500", "* 65", "F 180", "' 50", "·378"
  const currencyRegex = /(?:^|[^\w])(?:₹|Rs\.?|INR|[\?\*\'\"\`F;~·•\.])\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/i;
  const match = line.match(currencyRegex);
  if (match) {
    const rawVal = parseFloat(match[1].replace(/,/g, ''));
    if (!isNaN(rawVal) && rawVal > 0 && rawVal <= 200000) {
      if (!/^\d{1,2}:\d{2}$/.test(l)) {
        const isIncome =
          line.includes('+') ||
          l.includes('received') ||
          l.includes('cashback') ||
          l.includes('refund') ||
          l.includes('credited');
        return { amount: rawVal, isIncome };
      }
    }
  }

  // Pattern 2: Explicit "Amount: 65", "Amount : ₹65", "Paid: 65", "Total: 120"
  const amountPrefixRegex = /\b(?:amount|paid|total|debited|credited|transfer|sent|received)\s*[:\-]?\s*(?:[₹\?]|Rs\.?)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/i;
  const prefixMatch = line.match(amountPrefixRegex);
  if (prefixMatch) {
    const rawVal = parseFloat(prefixMatch[1].replace(/,/g, ''));
    if (!isNaN(rawVal) && rawVal > 0 && rawVal <= 200000) {
      return { amount: rawVal, isIncome: false };
    }
  }

  // Pattern 3: Indian slash amount notation: "65/-", "₹65/-", "150 /-"
  const slashRegex = /\b([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\s*\/\-/;
  const slashMatch = line.match(slashRegex);
  if (slashMatch) {
    const rawVal = parseFloat(slashMatch[1].replace(/,/g, ''));
    if (!isNaN(rawVal) && rawVal > 0 && rawVal <= 200000) {
      return { amount: rawVal, isIncome: false };
    }
  }

  // Pattern 4: Number followed by date, timestamp, or status anywhere in line e.g. "65 Today", "Auto 65 Today", "180 Yesterday"
  if (!isBankOrAccountLine(l)) {
    const numWithDateRegex = /\b([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\s+(?:today|yesterday|just now|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\d{1,2}:\d{2}|\d+\s*(?:hours?|days?|mins?)\s*ago|completed|successful)\b/i;
    const dateMatch = line.match(numWithDateRegex);
    if (dateMatch) {
      const rawVal = parseFloat(dateMatch[1].replace(/,/g, ''));
      if (!isNaN(rawVal) && rawVal >= 5 && rawVal <= 200000 && !/^(19|20)\d\d$/.test(dateMatch[1])) {
        return { amount: rawVal, isIncome: false };
      }
    }
  }

  // Pattern 5: Date, timestamp, or status followed by number e.g. "Today 65", "Yesterday 180", "18 Nov 340"
  if (!isBankOrAccountLine(l)) {
    const dateFollowedByNumRegex = /\b(?:today|yesterday|just now|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\d{1,2}:\d{2}|\d+\s*(?:hours?|days?|mins?)\s*ago|completed|successful|paid to|sent to|transfer to)\s+([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\b/i;
    const dateNumMatch = line.match(dateFollowedByNumRegex);
    if (dateNumMatch) {
      const rawVal = parseFloat(dateNumMatch[1].replace(/,/g, ''));
      if (!isNaN(rawVal) && rawVal >= 5 && rawVal <= 200000 && !/^(19|20)\d\d$/.test(dateNumMatch[1])) {
        return { amount: rawVal, isIncome: false };
      }
    }
  }

  // Pattern 6: Signed amounts: "+ ₹150", "- ₹15", "+ 500", "- 40"
  if (!isBankOrAccountLine(l)) {
    const signAmountRegex = /(?:^|\s)([\+\-–])\s*(?:[₹\?]|Rs\.?)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)(?:\s|$)/;
    const signMatch = line.match(signAmountRegex);
    if (signMatch) {
      const rawVal = parseFloat(signMatch[2].replace(/,/g, ''));
      if (!isNaN(rawVal) && rawVal > 0 && rawVal <= 200000) {
        const isIncome = signMatch[1] === '+';
        return { amount: rawVal, isIncome };
      }
    }
  }

  // Pattern 7: Line ending in an amount preceded by merchant: e.g. "Paid to Tea Stall 20" or "Swiggy 340"
  if (!isDateOrTimeLine(l) && !isBankOrAccountLine(l)) {
    const endAmountRegex = /\b([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\s*$/;
    const endMatch = line.match(endAmountRegex);
    if (endMatch) {
      const rawVal = parseFloat(endMatch[1].replace(/,/g, ''));
      if (!isNaN(rawVal) && rawVal >= 5 && rawVal <= 200000 && !/^(19|20)\d\d$/.test(endMatch[1])) {
        const beforeNum = line.slice(0, line.lastIndexOf(endMatch[1])).trim();
        if (beforeNum.length >= 3) {
          return { amount: rawVal, isIncome: false };
        }
      }
    }
  }

  // Pattern 8: Standalone number on its own line: e.g. "65", "180", "240.00", "50"
  if (!isDateOrTimeLine(l) && !isBankOrAccountLine(l) && !/^(19|20)\d\d$/.test(l)) {
    const standaloneNumRegex = /^\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\s*$/;
    const numMatch = line.match(standaloneNumRegex);
    if (numMatch) {
      const rawVal = parseFloat(numMatch[1].replace(/,/g, ''));
      if (!isNaN(rawVal) && rawVal >= 5 && rawVal <= 200000) {
        return { amount: rawVal, isIncome: false };
      }
    }
  }

  return null;
}

/**
 * Parses raw text from a UPI transaction history screenshot into an array of clean transactions.
 */
export function parseUpiHistoryText(rawText: string): ParsedHistoryItem[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const items: ParsedHistoryItem[] = [];
  const usedMerchantLines = new Set<number>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if this line contains a transaction amount
    const parsedAmount = extractAmountFromLine(line);
    if (!parsedAmount) continue;

    const { amount, isIncome: lineIncome } = parsedAmount;

    // Check surrounding lines for income keywords (e.g. "Received from", "Refund")
    let isIncome = lineIncome;
    if (i > 0) {
      const prev = lines[i - 1].toLowerCase();
      if (prev.includes('received from') || prev.includes('cashback') || prev.includes('refund')) {
        isIncome = true;
      }
    }

    const txnType: TransactionType = isIncome ? 'income' : 'expense';

    // Find the payee / merchant name
    let candidateMerchant = '';

    // Strategy 1A: If the line has text BEFORE the amount (e.g. "Auto Rickshaw Ride 65 Today" or "Swiggy 340")
    const amountIdx = line.search(new RegExp(`(?:^|[^\\w])(?:[₹\\?]|Rs\\.?|INR|[\\*\\\'\\\"\\\`F;~·•\\.])?\\s*${amount}\\b`));
    if (amountIdx > 2) {
      const beforeAmount = line.slice(0, amountIdx).trim();
      if (beforeAmount.length >= 3 && !isIgnoredMerchantLine(beforeAmount)) {
        candidateMerchant = cleanMerchantName(beforeAmount);
      }
    }

    // Strategy 1B: Check entire same line after removing amount & trailing date
    if (!candidateMerchant) {
      const cleanedSameLine = line
        .replace(/[\+\-–]?\s*(?:[₹\?]|Rs\.?|INR|[\*\'\"\`F;~·•\.])?\s*[0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?(?:\/\-)?/gi, '')
        .replace(/\b(?:today|yesterday|just now|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\d{1,2}:\d{2}|\d+\s*(?:hours?|days?|mins?)\s*ago|completed|successful|debited|credited|from)\b.*$/i, '')
        .trim();

      if (cleanedSameLine.length >= 3 && !isIgnoredMerchantLine(cleanedSameLine)) {
        candidateMerchant = cleanMerchantName(cleanedSameLine);
      }
    }

    // Strategy 2: Look backwards 1 to 4 lines (handles PhonePe, GPay, Paytm)
    if (!candidateMerchant) {
      for (let prevIdx = i - 1; prevIdx >= Math.max(0, i - 4); prevIdx--) {
        const candidate = lines[prevIdx].trim();
        if (!usedMerchantLines.has(prevIdx) && !isIgnoredMerchantLine(candidate)) {
          candidateMerchant = cleanMerchantName(candidate);
          usedMerchantLines.add(prevIdx);
          break;
        }
      }
    }

    // Strategy 3: Look forwards 1 to 2 lines if not found above
    if (!candidateMerchant && i + 1 < lines.length) {
      for (let nextIdx = i + 1; nextIdx <= Math.min(lines.length - 1, i + 2); nextIdx++) {
        const candidate = lines[nextIdx].trim();
        if (!usedMerchantLines.has(nextIdx) && !isIgnoredMerchantLine(candidate)) {
          candidateMerchant = cleanMerchantName(candidate);
          usedMerchantLines.add(nextIdx);
          break;
        }
      }
    }

    if (!candidateMerchant || candidateMerchant.length < 2) {
      candidateMerchant = txnType === 'income' ? 'Refund / Money Received' : 'UPI Payment';
    }

    // Look for date or relative time nearby
    let dateStr: string | undefined;
    for (let d = Math.max(0, i - 3); d <= Math.min(lines.length - 1, i + 3); d++) {
      if (d === i) continue;
      const l = lines[d];
      if (isDateOrTimeLine(l)) {
        dateStr = l;
        break;
      }
    }

    const catId = txnType === 'income' ? 'income' : inferCategoryFromMerchant(candidateMerchant);

    items.push({
      id: `history-item-${Date.now()}-${items.length}-${Math.random().toString(36).substr(2, 4)}`,
      merchant: candidateMerchant,
      amount,
      type: txnType,
      categoryId: catId,
      dateText: dateStr,
      isMicroUpi: txnType === 'expense' && amount <= 100,
      selected: true,
    });
  }

  // De-duplicate identical items
  const deduplicated: ParsedHistoryItem[] = [];
  items.forEach((item) => {
    const isDup = deduplicated.some(
      (d) => d.amount === item.amount && d.merchant.toLowerCase() === item.merchant.toLowerCase()
    );
    if (!isDup) {
      deduplicated.push(item);
    }
  });

  return deduplicated;
}

/**
 * Pre-canned realistic test samples representing real UPI history screenshots
 */
export const SAMPLE_HISTORY_SCREENSHOTS = [
  {
    id: 'phonepe-sample',
    title: 'PhonePe Commute & Market',
    description: 'Auto ride, Blinkit & Coconut (with bank details)',
    text: `History
Auto Rickshaw Ride
Paid to
₹ 65
Debited from
State Bank of India - 4321
Today, 10:15 AM

Blinkit Daily Needs
Paid to
₹ 180
Debited from
HDFC Bank - 8812
Yesterday, 07:45 PM

Tender Coconut Stall
Paid to
₹ 50
Yesterday, 04:30 PM`,
  },
  {
    id: 'gpay-sample',
    title: 'Google Pay Daily Run',
    description: 'Chai, Milk, Veggies & Lunch share',
    text: `Transactions
Search
Paid to Ramesh Tea Stall
₹ 15
14 Nov 2026, 11:20 am
Completed

Paid to Nandini Milk Parlour
₹ 35
14 Nov 2026, 08:15 am
Completed

Paid to Balaji Fresh Vegetables
₹ 240
13 Nov 2026, 06:45 pm
Completed

Received from Rahul Sharma
+ ₹ 500
13 Nov 2026, 02:30 pm
Completed`,
  },
  {
    id: 'paytm-sample',
    title: 'Paytm Food & Quick Eats',
    description: 'With A/C balance header ignored',
    text: `Balance & History
Paytm Payments Bank
A/C Balance: ₹12,450.00
Paid to Udupi Upahar
- ₹ 140
14 Nov, 01:15 PM

Swiggy Refund
+ ₹ 120
14 Nov, 11:00 AM

Paid to Blue Tokai Coffee
- ₹ 210
13 Nov, 05:20 PM`,
  },
];
