import { CategoryId, TransactionType } from '../types/expense';

export interface ParsedSmsResult {
  type: TransactionType; // 'expense' or 'income'
  isDebit: boolean;
  amount: number | null;
  merchant: string;
  suggestedCategory: CategoryId;
  rawText: string;
}

export function parseIndianFinancialSms(text: string): ParsedSmsResult | null {
  if (!text || text.trim().length === 0) return null;

  const lower = text.toLowerCase();

  // Distinguish Credit (Income/Refund) vs Debit (Spent/Expense)
  // Check if user's account was credited:
  // e.g. "a/c credited with", "credited by Rs", "credited for Rs", "refund of Rs ... credited", "received Rs ... from"
  const hasCredited = lower.includes('credited') || lower.includes('credit');
  const hasDebited = lower.includes('debited') || lower.includes('debit');
  const hasReceived = lower.includes('received') || lower.includes('cashback') || lower.includes('refund');
  const hasPaid = lower.includes('paid') || lower.includes('spent') || lower.includes('sent') || lower.includes('withdrawn') || lower.includes('deducted');

  let type: TransactionType = 'expense';

  if (hasReceived) {
    type = 'income';
  } else if (hasCredited && !hasDebited && !hasPaid) {
    // Only contains credit (e.g. "credited with Rs 500", "credited by Rs 1000")
    type = 'income';
  } else if (hasCredited && hasDebited) {
    // E.g. "A/c 1234 debited for Rs 15 and credited to Ramesh" -> User was debited!
    const debitIndex = Math.min(
      lower.indexOf('debited') === -1 ? 9999 : lower.indexOf('debited'),
      lower.indexOf('debit') === -1 ? 9999 : lower.indexOf('debit')
    );
    const creditIndex = Math.min(
      lower.indexOf('credited') === -1 ? 9999 : lower.indexOf('credited'),
      lower.indexOf('credit') === -1 ? 9999 : lower.indexOf('credit')
    );

    // If "debited" appears before "credited to [merchant]", it is a debit/expense
    if (debitIndex < creditIndex) {
      type = 'expense';
    } else {
      // E.g. "credited with Rs 500 ... no debit fee"
      type = 'income';
    }
  } else if (hasPaid || hasDebited) {
    type = 'expense';
  }

  // 1. Extract Amount
  let amount: number | null = null;
  const amountRegexes = [
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:debited(?:\s+by)?|credited(?:\s+by|\s+with)?|paid|sent|spent|received)\s+(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:debited|credited|deducted)/i,
  ];

  for (const rx of amountRegexes) {
    const match = text.match(rx);
    if (match && match[1]) {
      const cleaned = match[1].replace(/,/g, '');
      const parsed = parseFloat(cleaned);
      if (!isNaN(parsed) && parsed > 0) {
        amount = parsed;
        break;
      }
    }
  }

  // 2. Extract Merchant / Sender / VPA
  let merchant = '';
  if (type === 'income') {
    // Look for sender: "from Ramesh", "by Ramesh", "refund from Swiggy"
    const senderRegexes = [
      /(?:from\s+|by\s+|sender:\s*)([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+ref|\s+upi|\s+bal|\.|\s*$)/i,
      /(?:refund\s+(?:from\s+)?)([a-zA-Z0-9.\-_@ ]+?)(?:\s+credited|\s+on|\.|\s*$)/i,
    ];
    for (const rx of senderRegexes) {
      const match = text.match(rx);
      if (match && match[1]) {
        const candidate = match[1].trim();
        if (
          candidate.length > 2 &&
          !['a/c', 'account', 'bank', 'the', 'your'].includes(candidate.toLowerCase())
        ) {
          merchant = candidate.replace(/[.,;]+$/, '').trim();
          break;
        }
      }
    }
    if (!merchant) merchant = 'Money Received';
  } else {
    // Look for recipient: "to Ramesh", "credited to Ramesh", "at Store"
    const merchantRegexes = [
      /(?:to\s+(?:vpa\s+)?|credited\s+to\s+|at\s+)([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+ref|\s+upi|\s+bal|\.|\s*$)/i,
      /paid\s+(?:to\s+)?([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+using|\s+ref|\.|\s*$)/i,
      /(?:vpa\s+)([a-zA-Z0-9.\-_@]+)/i,
    ];

    for (const rx of merchantRegexes) {
      const match = text.match(rx);
      if (match && match[1]) {
        const candidate = match[1].trim();
        if (
          candidate.length > 2 &&
          !['a/c', 'account', 'card', 'bank', 'the'].includes(candidate.toLowerCase())
        ) {
          merchant = candidate.replace(/[.,;]+$/, '').trim();
          break;
        }
      }
    }
    if (!merchant) merchant = 'UPI Transfer';
  }

  // 3. Category Inference
  let suggestedCategory: CategoryId = type === 'income' ? 'income' : 'other';

  if (type === 'income') {
    suggestedCategory = 'income';
  } else {
    const fullText = (merchant + ' ' + text).toLowerCase();
    if (
      fullText.includes('tea') ||
      fullText.includes('chai') ||
      fullText.includes('cafe') ||
      fullText.includes('swiggy') ||
      fullText.includes('zomato') ||
      fullText.includes('food') ||
      fullText.includes('restaurant') ||
      fullText.includes('hotel') ||
      fullText.includes('kitchen') ||
      fullText.includes('bakery') ||
      fullText.includes('coffee') ||
      fullText.includes('tiffin')
    ) {
      suggestedCategory = 'food';
    } else if (
      fullText.includes('uber') ||
      fullText.includes('ola') ||
      fullText.includes('rapido') ||
      fullText.includes('metro') ||
      fullText.includes('auto') ||
      fullText.includes('irctc') ||
      fullText.includes('petrol') ||
      fullText.includes('fuel') ||
      fullText.includes('toll') ||
      fullText.includes('fastag')
    ) {
      suggestedCategory = 'commute';
    } else if (
      fullText.includes('zepto') ||
      fullText.includes('blinkit') ||
      fullText.includes('instamart') ||
      fullText.includes('bigbasket') ||
      fullText.includes('dmart') ||
      fullText.includes('supermarket') ||
      fullText.includes('kirana') ||
      fullText.includes('grocery')
    ) {
      suggestedCategory = 'groceries';
    } else if (
      fullText.includes('recharge') ||
      fullText.includes('airtel') ||
      fullText.includes('jio') ||
      fullText.includes('vi') ||
      fullText.includes('bill') ||
      fullText.includes('electricity') ||
      fullText.includes('bescom')
    ) {
      suggestedCategory = 'bills';
    } else if (
      fullText.includes('amazon') ||
      fullText.includes('flipkart') ||
      fullText.includes('myntra') ||
      fullText.includes('ajio')
    ) {
      suggestedCategory = 'shopping';
    } else if (
      fullText.includes('pharma') ||
      fullText.includes('apollo') ||
      fullText.includes('1mg') ||
      fullText.includes('hospital') ||
      fullText.includes('clinic')
    ) {
      suggestedCategory = 'medical';
    } else if (
      fullText.includes('bookmyshow') ||
      fullText.includes('pvr') ||
      fullText.includes('inox') ||
      fullText.includes('netflix') ||
      fullText.includes('spotify')
    ) {
      suggestedCategory = 'fun';
    }

    if (amount !== null && amount <= 30 && suggestedCategory === 'other') {
      suggestedCategory = 'food';
    }
  }

  return {
    type,
    isDebit: type === 'expense',
    amount,
    merchant,
    suggestedCategory,
    rawText: text,
  };
}
