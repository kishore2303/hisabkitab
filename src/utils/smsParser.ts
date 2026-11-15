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

  // Strip known disclaimers, card nouns, and security footers that pollute intent
  const cleaned = lower
    .replace(/debit\s+card/g, 'card')
    .replace(/credit\s+card/g, 'card')
    .replace(/(?:if\s+not|not)\s+(?:paid|done|requested)\s+by\s+you/g, '')
    .replace(/call\s+1800[\d\s-]+/g, '')
    .replace(/to\s+report\s+debit/g, '')
    .replace(/block\s+debit/g, '')
    .replace(/stop\s+debit/g, '');

  // Clear incoming signals
  const isIncomingPhrases =
    cleaned.includes('paid you') ||
    cleaned.includes('paid to you') ||
    cleaned.includes('paid to your') ||
    cleaned.includes('sent to you') ||
    cleaned.includes('sent you') ||
    cleaned.includes('transferred to you') ||
    cleaned.includes('transferred to your') ||
    cleaned.includes('received') ||
    cleaned.includes('refund') ||
    cleaned.includes('cashback') ||
    cleaned.includes('deposited') ||
    cleaned.includes('salary');

  const hasCredited =
    cleaned.includes('credited') ||
    /\b(cr|credited)\b/.test(cleaned);

  const hasDebited =
    cleaned.includes('debited') ||
    /\b(dr|debited)\b/.test(cleaned) ||
    cleaned.includes('spent') ||
    cleaned.includes('withdrawn') ||
    cleaned.includes('deducted') ||
    /(?:paid|sent)\s+(?:to|at)\s+(?!you)/.test(cleaned);

  let type: TransactionType = 'expense';

  // If user account is debited and credited to someone else
  if (hasDebited && hasCredited) {
    if (/(?:debited|deducted).*?credited\s+to/i.test(cleaned)) {
      type = 'expense';
    } else if (/(?:credited|received).*?(?:by|from|via|transferred)/i.test(cleaned)) {
      type = 'income';
    } else if (/a\/c.*?debited/i.test(cleaned)) {
      type = 'expense';
    } else if (/a\/c.*?credited/i.test(cleaned)) {
      type = 'income';
    } else {
      type = 'income';
    }
  } else if (isIncomingPhrases) {
    type = 'income';
  } else if (hasCredited && !hasDebited) {
    type = 'income';
  } else if (hasDebited) {
    type = 'expense';
  } else if (hasCredited) {
    type = 'income';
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
      const cleanedNum = match[1].replace(/,/g, '');
      const parsedNum = parseFloat(cleanedNum);
      if (!isNaN(parsedNum) && parsedNum > 0) {
        amount = parsedNum;
        break;
      }
    }
  }

  // 2. Extract Merchant / Sender
  let merchant = '';
  if (type === 'income') {
    // Check for recognizable merchants in refund contexts
    const knownBrands = ['swiggy', 'zomato', 'blinkit', 'zepto', 'amazon', 'flipkart', 'paytm', 'uber', 'ola'];
    for (const brand of knownBrands) {
      if (lower.includes(brand)) {
        merchant = brand.charAt(0).toUpperCase() + brand.slice(1) + ' Refund';
        break;
      }
    }

    if (!merchant) {
      const senderRegexes = [
        /([a-zA-Z0-9.\-_@ ]+?)\s+(?:paid|sent)\s+you/i,
        /(?:transfer\s+from|from|by\s+transfer\s+from|by)\s+([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+ref|\s+upi|\s+bal|\.|\s*$)/i,
        /refund\s+(?:of\s+(?:rs\.?|inr|₹)?\s*[\d,.]+\s+)?(?:from\s+)?([a-zA-Z0-9.\-_@ ]+?)(?:\s+credited|\s+on|\.|\s*$)/i,
      ];

      for (const rx of senderRegexes) {
        const match = text.match(rx);
        if (match && match[1]) {
          let candidate = match[1].trim().replace(/^of\s+/i, '');
          if (
            candidate.length > 2 &&
            !/^(?:rs\.?|inr|₹|\d|a\/c|account|bank|the|your|credited|debited)/i.test(candidate)
          ) {
            merchant = candidate.replace(/[.,;]+$/, '').trim();
            break;
          }
        }
      }
    }
    if (!merchant) merchant = 'Money Received (Credit)';
  } else {
    const merchantRegexes = [
      /(?:to\s+(?:vpa\s+)?|credited\s+to\s+|at\s+)([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+ref|\s+upi|\s+bal|\.|\s*$)/i,
      /paid\s+(?:to\s+)?([a-zA-Z0-9.\-_@ ]+?)(?:\s+on|\s+using|\s+ref|\.|\s*$)/i,
      /(?:vpa\s+)([a-zA-Z0-9.\-_@]+)/i,
    ];

    for (const rx of merchantRegexes) {
      const match = text.match(rx);
      if (match && match[1]) {
        let candidate = match[1].trim();
        if (
          candidate.length > 2 &&
          !/^(?:rs\.?|inr|₹|\d|a\/c|account|card|bank|the)/i.test(candidate)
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

  if (type === 'expense') {
    const fullText = (merchant + ' ' + text).toLowerCase();
    if (
      fullText.includes('tea') ||
      fullText.includes('chai') ||
      fullText.includes('coffee') ||
      fullText.includes('cafe') ||
      fullText.includes('swiggy') ||
      fullText.includes('zomato') ||
      fullText.includes('food') ||
      fullText.includes('restaurant') ||
      fullText.includes('hotel') ||
      fullText.includes('kitchen') ||
      fullText.includes('bakery') ||
      fullText.includes('tiffin') ||
      fullText.includes('bhavan') ||
      fullText.includes('darshini') ||
      fullText.includes('mess') ||
      fullText.includes('biryani') ||
      fullText.includes('coconut') ||
      fullText.includes('elaneer')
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
      fullText.includes('grocery') ||
      fullText.includes('veggie') ||
      fullText.includes('vegetable') ||
      fullText.includes('fruits') ||
      fullText.includes('hopcoms') ||
      fullText.includes('bazaar') ||
      fullText.includes('market') ||
      fullText.includes('milk') ||
      fullText.includes('nandini') ||
      fullText.includes('aavin') ||
      fullText.includes('heritage') ||
      fullText.includes('milma')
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
