import { CategoryId, Expense, TransactionType } from '../types/expense';
import { isSameDay, parseDateTextToTimestamp } from './formatters';
import { ParsedHistoryItem, SkipReason, inferCategoryFromMerchant } from './historyParser';

export interface CategoryStat {
  categoryId: CategoryId;
  total: number;
  count: number;
  percentage: number;
}

export interface StatementAnalysis {
  bankName: string;
  accountNumber?: string;
  statementPeriod?: string;
  totalDebits: number;
  totalCredits: number;
  netCashflow: number;
  debitCount: number;
  creditCount: number;
  microUpiCount: number;
  largestExpense?: { merchant: string; amount: number; categoryId: CategoryId };
  categoryBreakdown: CategoryStat[];
  transactions: ParsedHistoryItem[];
}

const MONTHS =
  'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december';

const DATE_PREFIX_REGEX = new RegExp(
  `^(\\d{1,2}[\\/\\-\\.]\\d{1,2}[\\/\\-\\.]\\d{2,4}|\\d{1,2}\\s+(?:${MONTHS})\\w*\\s+\\d{2,4})`,
  'i'
);

/**
 * Cleans ugly Indian bank narration strings into friendly payee/merchant names.
 * e.g. "UPI-SWIGGY-swiggy@icici-432187654321-Food" -> "Swiggy"
 * e.g. "TRANSFER TO UPI/DR/532187654321/RAMESH TEA/PYTM" -> "Ramesh Tea"
 * e.g. "ACH-BESCOM ELECTRICITY BILL-NOV2026" -> "Bescom Electricity Bill"
 */
export function cleanBankNarration(raw: string): string {
  let cleaned = raw
    // Remove dates inside narration
    .replace(/\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/g, '')
    .replace(
      new RegExp(`\\b\\d{1,2}\\s+(?:${MONTHS})\\w*\\s+\\d{2,4}\\b`, 'gi'),
      ''
    )
    // Remove reference / check / ACH codes
    .replace(/\b(?:ach|pos|ref|chq|txn|val)\s*[:\-]?\s*[0-9a-z]{6,20}\b/gi, '')
    .replace(/\b[0-9]{8,20}\b/g, '')
    // Remove Transfer to/from & Paid to / Received from
    .replace(/^TRANSFER\s+(?:TO|FROM)\s+/i, '')
    .replace(/^PAID\s+TO\s+/i, '')
    .replace(/^RECEIVED\s+FROM\s+/i, '')
    // Remove UPI prefixes and VPAs
    .replace(/^UPI\/(?:DR|CR)\/\d+\//i, '')
    .replace(/^UPI-([A-Z0-9_\s]+)-/i, '$1 ')
    .replace(/@[\w\.-]+/g, '')
    .replace(/^POS\s+[0-9X]+\s+/i, '')
    .replace(/^ACH-/i, '')
    // Clean replacement chars & symbols
    .replace(/\uFFFD+/g, '')
    .replace(/[\-\–\_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip duplicate adjacent words (e.g. "Swiggy Swiggy" -> "Swiggy")
  cleaned = cleaned.replace(/\b(\w+)\s+\1\b/gi, '$1');

  if (cleaned.length > 2) {
    return cleaned
      .split(' ')
      .filter((w) => w.length > 0)
      .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }
  return 'Bank Transaction';
}

/**
 * Detects whether a transaction is a self-transfer (wallet top-up) or investment
 * so it isn't double-counted as daily consumption spend.
 */
export function detectSkipReason(merchant: string): SkipReason | undefined {
  const m = merchant.toLowerCase();
  if (
    m.includes('top up wallet') ||
    m.includes('top-up wallet') ||
    m.includes('wallet topup') ||
    m.includes('add money to wallet')
  ) {
    return 'wallet_topup';
  }
  if (
    m.includes('gold purchased') ||
    m.includes('digital gold') ||
    m.includes('mutual fund') ||
    /\bsip\b/.test(m)
  ) {
    return 'investment';
  }
  return undefined;
}

/**
 * Flags parsed items that already exist in the user's saved ledger using 1-to-1 matching
 * (amount + type + same calendar day + matching merchant).
 */
export function markDuplicatesAgainstExisting(
  items: ParsedHistoryItem[],
  existingExpenses: Expense[]
): ParsedHistoryItem[] {
  if (!existingExpenses || existingExpenses.length === 0) return items;

  const usedExistingIds = new Set<string>();

  return items.map((item) => {
    // Preserve existing wallet_topup / investment skip reasons
    const itemTs = parseDateTextToTimestamp(item.dateText, Date.now());
    const normMerchant = item.merchant.toLowerCase().trim();

    const match = existingExpenses.find((exp) => {
      if (usedExistingIds.has(exp.id)) return false;
      const expType = exp.type || 'expense';
      if (expType !== item.type) return false;
      if (Math.abs(exp.amount - item.amount) > 0.01) return false;
      if (item.dateText && !isSameDay(itemTs, exp.timestamp)) return false;

      const expMerchant = (exp.merchant || exp.note || '').toLowerCase().trim();
      return (
        expMerchant === normMerchant ||
        expMerchant.includes(normMerchant) ||
        normMerchant.includes(expMerchant)
      );
    });

    if (match) {
      usedExistingIds.add(match.id);
      return {
        ...item,
        selected: false,
        skipReason: 'duplicate' as SkipReason,
      };
    }

    return item;
  });
}

/**
 * Identifies bank name from header text
 */
function detectBankName(text: string): string {
  const l = text.replace(/\s+/g, ' ').toLowerCase();
  if (
    l.includes('phonepe') ||
    l.includes('transaction statement for') ||
    l.includes('support.phonepe.com')
  ) {
    return 'PhonePe Statement';
  }
  if (l.includes('google pay') || l.includes('gpay') || l.includes('google account')) {
    return 'Google Pay Statement';
  }
  if (l.includes('hdfc')) return 'HDFC Bank';
  if (l.includes('state bank of india') || l.includes('sbi')) return 'State Bank of India';
  if (l.includes('icici')) return 'ICICI Bank';
  if (l.includes('axis')) return 'Axis Bank';
  if (l.includes('kotak')) return 'Kotak Mahindra Bank';
  if (l.includes('paytm')) return 'Paytm Payments Bank';
  if (l.includes('credit card') || l.includes('sbi card') || l.includes('onecard')) {
    return 'Credit Card Statement';
  }
  return 'Bank Statement';
}

/**
 * Extracts statement period (e.g. "01/11/2026 to 15/11/2026" or "22 Oct, 2026 - 21 Nov, 2026")
 */
function detectStatementPeriod(text: string): string | undefined {
  const flat = text.replace(/\s+/g, ' ');
  // Format 1: "22 Oct, 2026 - 21 Nov, 2026" or "01 October 2026 - 31 October 2026"
  const rangeMatch = flat.match(
    /\b(\d{1,2}\s+[A-Za-z]+,?\s+\d{4}\s*-\s*\d{1,2}\s+[A-Za-z]+,?\s+\d{4})\b/
  );
  if (rangeMatch) {
    return rangeMatch[1].trim();
  }

  // Format 2: "Period: 01/11/2026 to 15/11/2026"
  const match = flat.match(
    /\b(?:period|statement period|duration)\s*[:\-]?\s*([0-9a-zA-Z\/\-\s]+(?:to|-)[0-9a-zA-Z\/\-\s]+)/i
  );
  if (match) {
    return match[1].trim();
  }
  return undefined;
}

/**
 * Parses PhonePe multi-line statement text into ParsedHistoryItem[]
 */
export function parsePhonePeStatement(rawText: string): ParsedHistoryItem[] {
  const lines = rawText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
  const items: ParsedHistoryItem[] = [];

  const dateRegex = /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}$/i;
  const timeRegex = /^\d{1,2}:\d{2}\s*(?:am|pm)$/i;
  const typeRegex = /^(DEBIT|CREDIT)$/i;
  const amountRegex = /^[à₹Rs\.]\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)$/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (dateRegex.test(line)) {
      const dateStr = line;
      let timeStr = '';
      let type: TransactionType = 'expense';
      let amount = 0;
      let merchant = '';

      for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
        const nextLine = lines[j];
        if (timeRegex.test(nextLine)) {
          timeStr = nextLine;
        } else if (typeRegex.test(nextLine)) {
          type = nextLine.toUpperCase() === 'CREDIT' ? 'income' : 'expense';
        } else {
          const amtMatch = nextLine.match(amountRegex);
          if (amtMatch) {
            amount = parseFloat(amtMatch[1].replace(/,/g, ''));
          } else if (
            nextLine.startsWith('Paid to ') ||
            nextLine.startsWith('Received from ') ||
            nextLine.startsWith('Top-up Wallet') ||
            nextLine.startsWith('Electricity bill') ||
            nextLine.startsWith('Gold Purchased') ||
            nextLine.startsWith('Water bill')
          ) {
            if (!merchant) {
              merchant = nextLine;
            }
          }
        }
        if (j > i + 1 && dateRegex.test(nextLine)) break;
      }

      if (amount > 0 && merchant) {
        const cleanMerchant = cleanBankNarration(merchant);
        const catId = type === 'income' ? 'income' : inferCategoryFromMerchant(cleanMerchant);
        const skipReason = type === 'expense' ? detectSkipReason(cleanMerchant) : undefined;

        items.push({
          id: `phonepe-stmt-${Date.now()}-${items.length}-${Math.random().toString(36).substr(2, 4)}`,
          merchant: cleanMerchant,
          amount,
          type,
          categoryId: catId,
          dateText: `${dateStr} ${timeStr}`.trim(),
          isMicroUpi: type === 'expense' && amount <= 100,
          selected: type === 'expense' && !skipReason,
          skipReason,
        });
      }
    }
  }

  return items;
}

/**
 * Parses individual bank statement row (tabular format)
 */
function parseStatementRow(
  line: string,
  index: number
): ParsedHistoryItem | null {
  const trimmed = line.trim();
  const dateMatch = trimmed.match(DATE_PREFIX_REGEX);
  if (!dateMatch) return null;

  const dateStr = dateMatch[1];
  let rest = trimmed.slice(dateMatch[0].length).trim();

  // If there is a second date (value date) right after, strip it
  const secondDateMatch = rest.match(DATE_PREFIX_REGEX);
  if (secondDateMatch) {
    rest = rest.slice(secondDateMatch[0].length).trim();
  }

  // Find all monetary amount numbers in the line
  const numRegex = /\b([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2}))\b/g;
  const numbers: { val: number; index: number }[] = [];
  let nm: RegExpExecArray | null;
  while ((nm = numRegex.exec(rest)) !== null) {
    numbers.push({
      val: parseFloat(nm[1].replace(/,/g, '')),
      index: nm.index,
    });
  }

  if (numbers.length === 0) return null;

  // In bank statements with >= 2 numbers at the end (txn amount & closing balance)
  let txnAmount = 0;
  let firstAmountIdx = -1;

  if (numbers.length >= 2) {
    txnAmount = numbers[numbers.length - 2].val;
    firstAmountIdx = numbers[numbers.length - 2].index;
  } else {
    txnAmount = numbers[0].val;
    firstAmountIdx = numbers[0].index;
  }

  if (txnAmount <= 0) return null;

  // Narration is everything before the amounts
  let rawNarration = rest.slice(0, firstAmountIdx).trim();

  // Strip trailing ref / chq numbers from narration if present
  rawNarration = rawNarration
    .replace(/\b(?:chq|ref|val|txn)?\s*[:\-]?\s*[0-9A-Z]{8,20}\s*$/i, '')
    .trim();

  const merchant = cleanBankNarration(rawNarration);

  // Determine transaction type
  const lowerLine = line.toLowerCase();
  let type: TransactionType = 'expense';
  if (
    lowerLine.includes('salary') ||
    lowerLine.includes('refund') ||
    lowerLine.includes('cashback') ||
    lowerLine.includes('interest') ||
    lowerLine.includes('dividend') ||
    lowerLine.includes('credit interest') ||
    /\bcr\b/.test(lowerLine) ||
    lowerLine.includes('received from')
  ) {
    if (
      !/\bdr\b/.test(lowerLine) &&
      !lowerLine.includes('debited') &&
      !lowerLine.includes('credit card payment')
    ) {
      type = 'income';
    }
  }

  const catId = type === 'income' ? 'income' : inferCategoryFromMerchant(merchant);
  const skipReason = type === 'expense' ? detectSkipReason(merchant) : undefined;

  return {
    id: `stmt-item-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 4)}`,
    merchant,
    amount: txnAmount,
    type,
    categoryId: catId,
    dateText: dateStr,
    isMicroUpi: type === 'expense' && txnAmount <= 100,
    selected: type === 'expense' && !skipReason,
    skipReason,
  };
}

/**
 * Parses Google Pay PDF statement text (works for both word-per-line PDF extraction and OCR text).
 */
export function parseGooglePayStatement(rawText: string): ParsedHistoryItem[] {
  const flat = rawText.replace(/\s+/g, ' ');
  const gpayRegex = new RegExp(
    `(\\d{1,2}\\s+(?:${MONTHS}),?\\s+\\d{4})\\s+(\\d{1,2}:\\d{2}\\s*(?:AM|PM))\\s+(Paid to|Received from|Sent to)\\s+([\\s\\S]*?)\\s+UPI Transaction ID:\\s*\\S+\\s+(?:Paid by|Credited to)\\s+[\\s\\S]*?\\s+[₹à]\\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\\.[0-9]{1,2})?)`,
    'gi'
  );

  const items: ParsedHistoryItem[] = [];
  let m: RegExpExecArray | null;

  while ((m = gpayRegex.exec(flat)) !== null) {
    const dateText = `${m[1]} ${m[2]}`.trim();
    const isIncome = m[3].toLowerCase().startsWith('received');
    const type: TransactionType = isIncome ? 'income' : 'expense';
    const merchant = cleanBankNarration(m[4].trim());
    const amount = parseFloat(m[5].replace(/,/g, ''));

    if (!isNaN(amount) && amount > 0) {
      const catId = type === 'income' ? 'income' : inferCategoryFromMerchant(merchant);
      const skipReason = type === 'expense' ? detectSkipReason(merchant) : undefined;

      items.push({
        id: `gpay-stmt-${Date.now()}-${items.length}-${Math.random().toString(36).substr(2, 4)}`,
        merchant,
        amount,
        type,
        categoryId: catId,
        dateText,
        isMicroUpi: type === 'expense' && amount <= 100,
        selected: type === 'expense' && !skipReason,
        skipReason,
      });
    }
  }

  return items;
}

/**
 * Parses raw text from a bank, PhonePe, Google Pay, or credit card statement and generates
 * both an itemized transaction list and an executive financial analysis.
 */
export function parseBankStatement(rawText: string): StatementAnalysis {
  if (!rawText || !rawText.trim()) {
    return {
      bankName: 'Bank Statement',
      totalDebits: 0,
      totalCredits: 0,
      netCashflow: 0,
      debitCount: 0,
      creditCount: 0,
      microUpiCount: 0,
      categoryBreakdown: [],
      transactions: [],
    };
  }

  const bankName = detectBankName(rawText);
  const statementPeriod = detectStatementPeriod(rawText);

  // Try PhonePe multi-line -> Google Pay -> Standard tabular bank statement
  const phonePeTransactions = parsePhonePeStatement(rawText);
  const gpayTransactions =
    phonePeTransactions.length === 0 ? parseGooglePayStatement(rawText) : [];
  let transactions: ParsedHistoryItem[] = [];

  if (phonePeTransactions.length > 0) {
    transactions = phonePeTransactions;
  } else if (gpayTransactions.length > 0) {
    transactions = gpayTransactions;
  } else {
    // Standard tabular statement parsing (HDFC, SBI, ICICI, etc.)
    const lines = rawText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    lines.forEach((line, idx) => {
      const item = parseStatementRow(line, idx);
      if (item) {
        transactions.push(item);
      }
    });
  }

  // Calculate executive analysis
  let totalDebits = 0;
  let totalCredits = 0;
  let debitCount = 0;
  let creditCount = 0;
  let microUpiCount = 0;
  let largestExpense: { merchant: string; amount: number; categoryId: CategoryId } | undefined;

  const categoryTotals: Record<CategoryId, { total: number; count: number }> = {
    food: { total: 0, count: 0 },
    groceries: { total: 0, count: 0 },
    commute: { total: 0, count: 0 },
    shopping: { total: 0, count: 0 },
    bills: { total: 0, count: 0 },
    medical: { total: 0, count: 0 },
    fun: { total: 0, count: 0 },
    income: { total: 0, count: 0 },
    other: { total: 0, count: 0 },
  };

  transactions.forEach((t) => {
    if (t.type === 'expense') {
      totalDebits += t.amount;
      debitCount++;
      if (t.isMicroUpi) microUpiCount++;

      if (!largestExpense || t.amount > largestExpense.amount) {
        largestExpense = {
          merchant: t.merchant,
          amount: t.amount,
          categoryId: t.categoryId,
        };
      }

      categoryTotals[t.categoryId].total += t.amount;
      categoryTotals[t.categoryId].count++;
    } else {
      totalCredits += t.amount;
      creditCount++;
      categoryTotals['income'].total += t.amount;
      categoryTotals['income'].count++;
    }
  });

  const netCashflow = totalCredits - totalDebits;

  // Build sorted category breakdown
  const categoryBreakdown: CategoryStat[] = (
    Object.keys(categoryTotals) as CategoryId[]
  )
    .filter((cat) => cat !== 'income' && categoryTotals[cat].total > 0)
    .map((cat) => ({
      categoryId: cat,
      total: categoryTotals[cat].total,
      count: categoryTotals[cat].count,
      percentage:
        totalDebits > 0 ? Math.round((categoryTotals[cat].total / totalDebits) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    bankName,
    statementPeriod,
    totalDebits: Math.round(totalDebits * 100) / 100,
    totalCredits: Math.round(totalCredits * 100) / 100,
    netCashflow: Math.round(netCashflow * 100) / 100,
    debitCount,
    creditCount,
    microUpiCount,
    largestExpense,
    categoryBreakdown,
    transactions,
  };
}

/**
 * Pre-canned realistic test statements for immediate 1-tap testing
 */
export const SAMPLE_STATEMENTS = [
  {
    id: 'phonepe-monthly',
    bank: 'PhonePe',
    title: 'PhonePe Transaction Statement',
    subtitle: '143 txns • Full monthly statement with UPI spends',
    text: `Transaction Statement for 9985482994
22 Oct, 2026 - 21 Nov, 2026
Date Transaction Details Type Amount
Nov 21, 2026
03:22 pm
DEBIT
₹1,000
Paid to EO TTD GENERAL ACCOUNT VIRTUAL SEVAS
Transaction ID T2611211522042277468592
Nov 21, 2026
12:53 am
DEBIT
₹378
Paid to MOHD RIYAZ KHAN
Nov 20, 2026
09:30 pm
DEBIT
₹70
Paid to NAGESH PS Stores
Nov 20, 2026
09:17 pm
DEBIT
₹140
Paid to NAGESH PS Stores
Nov 20, 2026
07:42 pm
DEBIT
₹1,159
Paid to Swiggy Ltd
Nov 20, 2026
06:20 pm
DEBIT
₹165
Paid to JYOTHI PALIPI
Nov 20, 2026
06:11 pm
DEBIT
₹25
Paid to Naguboina Subbarao
Nov 20, 2026
06:05 pm
DEBIT
₹1,830
Paid to TELANGANA STATE ROAD TRANSPORT CORPORATION
Nov 19, 2026
05:10 pm
DEBIT
₹1,000
Paid to Vallakati Raju
Nov 18, 2026
07:50 am
DEBIT
₹3,689.35
Paid to MS TRIMULGHERRY FILLING STATION
Nov 16, 2026
09:28 pm
DEBIT
₹508.15
Paid to IRCTC Ticketing
Nov 15, 2026
04:37 pm
DEBIT
₹448
Paid to Blinkit
Nov 14, 2026
09:09 pm
DEBIT
₹5,000
Paid to SPARK DENTAL CLINIC
Nov 11, 2026
10:34 am
CREDIT
₹6,500
Received from SHANKAR HONYAL
Nov 08, 2026
04:21 pm
DEBIT
₹1,703
Electricity bill paid 107465669`,
  },
  {
    id: 'hdfc-monthly',
    bank: 'HDFC Bank',
    title: 'HDFC Bank Monthly Statement',
    subtitle: '10 txns • Swiggy, Blinkit, Salary & Bills',
    text: `HDFC BANK STATEMENT OF ACCOUNT
Account No: 50100234567890
Statement Period: 01/11/2026 to 15/11/2026

Date       Narration                                       Chq/Ref No    Value Dt   Withdrawal (Dr)   Deposit (Cr)   Balance
01/11/26   UPI-SWIGGY-swiggy@icici-432187654321-Food       432187654321  01/11/26            450.00                  45,210.50
02/11/26   UPI-BLINKIT-blinkit@hdfcbank-987654321098-Store 987654321098  02/11/26            890.00                  44,320.50
03/11/26   SALARY CREDIT - TECHCORP INDIA PVT LTD          ACH11223344   03/11/26                            85,000.00 1,29,320.50
05/11/26   UPI-ZOMATO-zomato@axisbank-456789012345-Dinner  456789012345  05/11/26            620.00                 1,28,700.50
07/11/26   ACH-BESCOM ELECTRICITY BILL-NOV2026             ACH88776655   07/11/26          1,450.00                 1,27,250.50
08/11/26   POS 412345XXXXXX1234 RELIANCE SMART BAZAAR     POS99887711   08/11/26          2,340.00                 1,24,910.50
10/11/26   UPI-RAPIDO-rapido@icici-112233445566-Bike       112233445566  10/11/26             65.00                 1,24,845.50
12/11/26   UPI-TEA STALL-ramesh@paytm-334455667788-Chai   334455667788  12/11/26             20.00                 1,24,825.50
14/11/26   UPI-APOLLO PHARMACY-apollo@hdfc-990011223344   990011223344  14/11/26            380.00                 1,24,445.50
15/11/26   REFUND SWIGGY LTD CANCELLED ORDER               REF44556677   15/11/26                               180.00 1,24,625.50`,
  },
  {
    id: 'sbi-savings',
    bank: 'State Bank of India',
    title: 'SBI Savings Account Statement',
    subtitle: '5 txns • Daily UPI, Fuel & Groceries',
    text: `STATE BANK OF INDIA
Account Name: KISHORE KUMAR
Statement Period: 01 Nov 2026 to 10 Nov 2026
Txn Date    Value Date   Description                                  Ref No       Debit        Credit       Balance
01 Nov 2026 01 Nov 2026  TRANSFER TO UPI/DR/532187654321/RAMESH TEA   532187654321        25.00              18,475.00
03 Nov 2026 03 Nov 2026  TRANSFER TO UPI/DR/532187654322/AUTO RIDE    532187654322        85.00              18,390.00
05 Nov 2026 05 Nov 2026  TRANSFER TO UPI/DR/532187654323/DMART READY  532187654323     1,850.00              16,540.00
08 Nov 2026 08 Nov 2026  CREDIT INTEREST CAPITALIZED                  SB12345678                      145.00 16,685.00
10 Nov 2026 10 Nov 2026  TRANSFER TO UPI/DR/532187654324/INDIAN OIL   532187654324       500.00              16,185.00`,
  },
  {
    id: 'credit-card',
    bank: 'Credit Card Statement',
    title: 'Credit Card Monthly Bill',
    subtitle: '5 txns • Netflix, Amazon, Swiggy & Payment',
    text: `CREDIT CARD STATEMENT OF TRANSACTIONS
Card Number: XXXX-XXXX-XXXX-4589
Statement Date: 15/11/2026

Date        Transaction Details                          Amount    Dr/Cr
04/11/2026  NETFLIX ENTERTAINMENT MUMBAI                 649.00    Dr
07/11/2026  AMAZON PAY INDIA ONLINE RETAIL              1,899.00   Dr
09/11/2026  FLIPKART INTERNET BANGALORE                 2,450.00   Dr
12/11/2026  PAYMENT RECEIVED VIA CRED - THANK YOU      15,000.00   Cr
14/11/2026  APOLLO PHARMACY HYDERABAD                     320.00   Dr`,
  },
];
