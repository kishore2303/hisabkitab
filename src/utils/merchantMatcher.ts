import { CategoryId, Expense } from '../types/expense';

export interface MerchantRule {
  categoryId: CategoryId;
  merchantLabel?: string;
  updatedAt: number;
}

export type MerchantRulesMap = Record<string, MerchantRule>;

const NOISE_WORDS = new Set([
  'upi',
  'dr',
  'cr',
  'paid',
  'to',
  'from',
  'received',
  'sent',
  'payment',
  'vpa',
  'ref',
  'txn',
  'imps',
  'neft',
  'rtgs',
  'pos',
  'atm',
  'ach',
  'transfer',
]);

/**
 * Normalizes a merchant, VPA, or transaction description into a canonical vendor key
 * so variations like "UPI/DR/123456/GOLD PURCHASED" and "Gold Purchased" match cleanly.
 */
export function normalizeVendorKey(text?: string | null): string {
  if (!text) return '';

  // Strip parenthetical dates like "(29 Nov)" appended during import
  const withoutParens = text.replace(/\([^)]*\)/g, ' ');

  // Remove long numeric reference numbers (>= 4 digits) and punctuation
  const cleaned = withoutParens
    .toLowerCase()
    .replace(/@[a-z0-9._-]+/g, '') // strip UPI handle suffix (@okaxis, @ybl, etc.)
    .replace(/\b\d{4,}\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const tokens = cleaned
    .split(' ')
    .filter((t) => t.length > 1 && !NOISE_WORDS.has(t));

  return tokens.join(' ').trim();
}

export function areVendorsSimilar(a?: string | null, b?: string | null): boolean {
  const keyA = normalizeVendorKey(a);
  const keyB = normalizeVendorKey(b);
  if (!keyA || !keyB) return false;
  if (keyA === keyB) return true;

  // Substring match only when both keys are meaningful (>= 4 chars)
  if (keyA.length >= 4 && keyB.length >= 4) {
    return keyA.includes(keyB) || keyB.includes(keyA);
  }
  return false;
}

export function isSimilarTransaction(
  source: Pick<Expense, 'id' | 'type' | 'merchant' | 'note' | 'rawSms'>,
  candidate: Pick<Expense, 'id' | 'type' | 'merchant' | 'note' | 'rawSms'>
): boolean {
  if (source.id === candidate.id) return false;

  const sourceType = source.type || 'expense';
  const candidateType = candidate.type || 'expense';
  if (sourceType !== candidateType) return false;

  const sourceCandidates = [source.merchant, source.note].filter(Boolean);
  const targetCandidates = [candidate.merchant, candidate.note, candidate.rawSms].filter(Boolean);

  for (const s of sourceCandidates) {
    for (const t of targetCandidates) {
      if (areVendorsSimilar(s, t)) return true;
    }
  }
  return false;
}

export function findSimilarExpenses(source: Expense, allExpenses: Expense[]): Expense[] {
  return allExpenses.filter((exp) => isSimilarTransaction(source, exp));
}

export function findMatchingMerchantRule(
  text: string | undefined | null,
  rules: MerchantRulesMap
): MerchantRule | null {
  const key = normalizeVendorKey(text);
  if (!key) return null;

  if (rules[key]) return rules[key];

  // Fallback: substring match against learned keys (>= 4 chars)
  if (key.length >= 4) {
    for (const [ruleKey, rule] of Object.entries(rules)) {
      if (ruleKey.length >= 4 && (key.includes(ruleKey) || ruleKey.includes(key))) {
        return rule;
      }
    }
  }
  return null;
}

export function upsertMerchantRule(
  rules: MerchantRulesMap,
  vendorTexts: (string | undefined | null)[],
  categoryId: CategoryId,
  merchantLabel?: string
): MerchantRulesMap {
  const next = { ...rules };
  const now = Date.now();
  for (const raw of vendorTexts) {
    const key = normalizeVendorKey(raw);
    if (key.length >= 2) {
      next[key] = {
        categoryId,
        merchantLabel: merchantLabel?.trim() || undefined,
        updatedAt: now,
      };
    }
  }
  return next;
}
