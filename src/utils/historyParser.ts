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

// Noise lines commonly present in UPI transaction history screenshots to discard
const NOISE_WORDS = [
  'transactions',
  'transaction history',
  'history',
  'balance & history',
  'completed',
  'successful',
  'success',
  'pending',
  'failed',
  'debited from',
  'credited to',
  'upi id',
  'upi transaction id',
  'google transaction id',
  'utr',
  'bank ref',
  'ref no',
  'search',
  'filter',
  'filters',
  'payment to',
  'paid to',
  'sent to',
  'received from',
  'transferred to',
  'money sent to',
  'money received from',
  'to:',
  'from:',
  'view balance',
  'check balance',
  'help',
  'repeat',
  'share',
  'split with friends',
];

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
    .replace(/^(paid to|payment to|sent to|money sent to|transferred to|transfer to)\s+/i, '')
    .replace(/^(received from|money received from|from)\s+/i, '')
    .replace(/^to:\s*/i, '')
    .replace(/^[•\-\*\>]\s*/, '')
    .trim();

  // If ends with @upi or UPI ID, strip or format
  cleaned = cleaned.replace(/@\w+$/i, '').trim();

  // Capitalize neatly
  if (cleaned.length > 0) {
    return cleaned
      .split(' ')
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
  }

  return 'Local Vendor';
}

/**
 * Parses raw text from a UPI transaction history screenshot into an array of transactions.
 */
export function parseUpiHistoryText(rawText: string): ParsedHistoryItem[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const items: ParsedHistoryItem[] = [];

  // Regex patterns to identify amounts
  // Matches ₹15, ₹ 240, Rs. 50, Rs 500.00, -₹65, +₹140, 15.00, etc.
  const amountRegex = /(?:[₹\+–\-]|Rs\.?|INR)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|\b[0-9]{2,6}\b)/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lowerLine = line.toLowerCase();

    // Check if line contains an amount
    // Must contain ₹ or Rs or start with - / + or have typical currency indicators
    const hasCurrencySign =
      line.includes('₹') ||
      line.includes('Rs') ||
      line.includes('rs') ||
      line.includes('INR') ||
      /^[\+\-–]\s*[0-9]/.test(line);

    if (!hasCurrencySign) {
      continue;
    }

    // Extract amount
    const match = line.match(amountRegex);
    if (!match) continue;

    const rawNumStr = match[1].replace(/,/g, '');
    const amountVal = parseFloat(rawNumStr);

    // Validate sane amount
    if (isNaN(amountVal) || amountVal <= 0 || amountVal > 500000) {
      continue;
    }

    // Determine type: expense vs income
    const isIncome =
      line.includes('+') ||
      lowerLine.includes('received') ||
      lowerLine.includes('cashback') ||
      lowerLine.includes('refund') ||
      (i > 0 && lines[i - 1].toLowerCase().includes('received from')) ||
      (i > 0 && lines[i - 1].toLowerCase().includes('cashback')) ||
      (i > 0 && lines[i - 1].toLowerCase().includes('refund'));

    const txnType: TransactionType = isIncome ? 'income' : 'expense';

    // Find the merchant/payee name from neighboring lines
    let candidateMerchant = '';

    // Check same line first if amount is part of "Paid to Ramesh ₹15"
    const cleanedSameLine = line
      .replace(/[₹\+–\-]/g, '')
      .replace(/Rs\.?/gi, '')
      .replace(/INR/gi, '')
      .replace(match[1], '')
      .trim();

    if (cleanedSameLine.length > 3 && !NOISE_WORDS.includes(cleanedSameLine.toLowerCase())) {
      candidateMerchant = cleanMerchantName(cleanedSameLine);
    }

    // If not on same line, look up 1-2 lines before or 1 line after
    if (!candidateMerchant) {
      for (let prevIdx = i - 1; prevIdx >= Math.max(0, i - 3); prevIdx--) {
        const candidate = lines[prevIdx].trim();
        const candLower = candidate.toLowerCase();

        // Skip noise lines
        const isNoise = NOISE_WORDS.some((nw) => candLower === nw || candLower.startsWith('debited') || candLower.startsWith('upi ref'));
        const isAnotherAmount = candidate.includes('₹') || candidate.includes('Rs');

        if (!isNoise && !isAnotherAmount && candidate.length >= 2) {
          candidateMerchant = cleanMerchantName(candidate);
          break;
        }
      }
    }

    // If still empty, check lines immediately following
    if (!candidateMerchant && i + 1 < lines.length) {
      const candidate = lines[i + 1].trim();
      const candLower = candidate.toLowerCase();
      const isNoise = NOISE_WORDS.some((nw) => candLower === nw);
      const isAnotherAmount = candidate.includes('₹') || candidate.includes('Rs');
      const isDate = /(today|yesterday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|[0-9]{1,2}:[0-9]{2})/i.test(candidate);

      if (!isNoise && !isAnotherAmount && !isDate && candidate.length >= 2) {
        candidateMerchant = cleanMerchantName(candidate);
      }
    }

    if (!candidateMerchant || candidateMerchant.length < 2) {
      candidateMerchant = txnType === 'income' ? 'Refund / Money Received' : 'UPI Payment';
    }

    // Look for date or time nearby
    let dateStr: string | undefined;
    for (let d = Math.max(0, i - 2); d <= Math.min(lines.length - 1, i + 2); d++) {
      if (d === i) continue;
      const l = lines[d];
      if (
        /(today|yesterday|just now|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b|\b\d{1,2}:\d{2}\s*(?:am|pm)?\b)/i.test(
          l
        )
      ) {
        dateStr = l;
        break;
      }
    }

    const catId = txnType === 'income' ? 'income' : inferCategoryFromMerchant(candidateMerchant);

    items.push({
      id: `history-item-${Date.now()}-${items.length}-${Math.random().toString(36).substr(2, 4)}`,
      merchant: candidateMerchant,
      amount: amountVal,
      type: txnType,
      categoryId: catId,
      dateText: dateStr,
      isMicroUpi: txnType === 'expense' && amountVal <= 100,
      selected: true, // Selected by default for easy 1-tap logging
    });
  }

  // De-duplicate any identical items found consecutively with the same amount & merchant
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
    id: 'gpay-sample',
    title: 'Google Pay Daily Run',
    description: 'Chai, Milk, Veggies & Lunch share',
    text: `Transactions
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
₹ 500
13 Nov 2026, 02:30 pm
Completed`,
  },
  {
    id: 'phonepe-sample',
    title: 'PhonePe Commute & Market',
    description: 'Auto ride, Blinkit & Coconut',
    text: `History
Auto Rickshaw Ride
Paid to
₹ 65
Today, 10:15 AM

Blinkit Daily Needs
Paid to
₹ 180
Yesterday, 07:45 PM

Tender Coconut Stall
Paid to
₹ 50
Yesterday, 04:30 PM`,
  },
  {
    id: 'paytm-sample',
    title: 'Paytm Food & Quick Eats',
    description: 'Udupi tiffin & Swiggy refund',
    text: `Balance & History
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
