import { CategoryId } from '../types/expense';

export interface ParsedSmsResult {
  isDebit: boolean;
  amount: number | null;
  merchant: string;
  suggestedCategory: CategoryId;
  rawText: string;
}

export function parseIndianFinancialSms(text: string): ParsedSmsResult | null {
  if (!text || text.trim().length === 0) return null;

  const lower = text.toLowerCase();

  // Check if it's a debit / payment transaction
  const isDebit =
    lower.includes('debited') ||
    lower.includes('paid') ||
    lower.includes('sent') ||
    lower.includes('spent') ||
    lower.includes('debit') ||
    lower.includes('withdrawn') ||
    lower.includes('deducted');

  // If it's purely a credit SMS (e.g. "credited with Rs 500") and NOT a debit
  const isCreditOnly =
    (lower.includes('credited') || lower.includes('received')) && !isDebit;

  if (isCreditOnly) {
    return {
      isDebit: false,
      amount: null,
      merchant: '',
      suggestedCategory: 'other',
      rawText: text,
    };
  }

  // 1. Extract Amount
  // Matches: "debited by Rs 45.00", "debited by 45.00", "Rs. 45", "INR 1,250.00", "paid 40 to", "Rs 15"
  let amount: number | null = null;
  const amountRegexes = [
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:debited(?:\s+by)?|paid|sent|spent)\s+(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:debited|deducted)/i,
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

  // 2. Extract Merchant / VPA / Receiver
  let merchant = '';
  const merchantRegexes = [
    /(?:to\s+(?:vpa\s+)?|credited\s+to\s+|at\s+)([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+ref|\s+upi|\s+bal|\.|\s*$)/i,
    /paid\s+(?:to\s+)?([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+using|\s+ref|\.|\s*$)/i,
    /(?:vpa\s+)([a-zA-Z0-9.\-_@]+)/i,
  ];

  for (const rx of merchantRegexes) {
    const match = text.match(rx);
    if (match && match[1]) {
      const candidate = match[1].trim();
      // Filter out generic filler words
      if (
        candidate.length > 2 &&
        !['a/c', 'account', 'card', 'bank', 'the'].includes(candidate.toLowerCase())
      ) {
        // Strip out trailing punctuation
        merchant = candidate.replace(/[.,;]+$/, '').trim();
        break;
      }
    }
  }

  // 3. Category Inference based on Merchant or text keywords
  const fullText = (merchant + ' ' + text).toLowerCase();
  let suggestedCategory: CategoryId = 'other';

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
    fullText.includes('burger') ||
    fullText.includes('pizza') ||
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
    fullText.includes('indian oil') ||
    fullText.includes('hpcl') ||
    fullText.includes('bpcl') ||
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
    fullText.includes('grocery') ||
    fullText.includes('vegetables') ||
    fullText.includes('fruits')
  ) {
    suggestedCategory = 'groceries';
  } else if (
    fullText.includes('recharge') ||
    fullText.includes('airtel') ||
    fullText.includes('jio') ||
    fullText.includes('vi') ||
    fullText.includes('bill') ||
    fullText.includes('electricity') ||
    fullText.includes('bescom') ||
    fullText.includes('tneb') ||
    fullText.includes('water') ||
    fullText.includes('broadband') ||
    fullText.includes('wifi') ||
    fullText.includes('gas')
  ) {
    suggestedCategory = 'bills';
  } else if (
    fullText.includes('amazon') ||
    fullText.includes('flipkart') ||
    fullText.includes('myntra') ||
    fullText.includes('ajio') ||
    fullText.includes('zara') ||
    fullText.includes('h&m') ||
    fullText.includes('store')
  ) {
    suggestedCategory = 'shopping';
  } else if (
    fullText.includes('pharma') ||
    fullText.includes('apollo') ||
    fullText.includes('1mg') ||
    fullText.includes('netmeds') ||
    fullText.includes('med') ||
    fullText.includes('hospital') ||
    fullText.includes('clinic') ||
    fullText.includes('doctor')
  ) {
    suggestedCategory = 'medical';
  } else if (
    fullText.includes('bookmyshow') ||
    fullText.includes('pvr') ||
    fullText.includes('inox') ||
    fullText.includes('netflix') ||
    fullText.includes('spotify') ||
    fullText.includes('cinema') ||
    fullText.includes('play')
  ) {
    suggestedCategory = 'fun';
  }

  // If amount is very small (<= 25) and no merchant, highly likely Chai/Snacks
  if (amount !== null && amount <= 30 && suggestedCategory === 'other') {
    suggestedCategory = 'food';
  }

  return {
    isDebit,
    amount,
    merchant: merchant || 'UPI Transfer',
    suggestedCategory,
    rawText: text,
  };
}
