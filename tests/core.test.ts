declare function require(name: string): any;
const test = require('node:test');
const assert = require('node:assert/strict');

import { parseDateTextToTimestamp, isSameDay } from '../src/utils/formatters';
import {
  normalizeVendorKey,
  areVendorsSimilar,
  isSimilarTransaction,
} from '../src/utils/merchantMatcher';
import {
  parseUpiNotification,
  isDuplicateAutoExpense,
} from '../src/utils/upiNotificationParser';

test('parseDateTextToTimestamp: handles Dec screenshot imported in Jan without future year', () => {
  // Reference date: Jan 3, 2027
  const janRef = new Date(2027, 0, 3, 12, 0, 0, 0).getTime();
  const parsed = parseDateTextToTimestamp('29 Dec', janRef, janRef);
  const d = new Date(parsed);
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 11); // December
  assert.equal(d.getDate(), 29);
});

test('parseDateTextToTimestamp: handles explicit DD Month YYYY and Month DD, YYYY', () => {
  const ref = new Date(2026, 11, 7, 12, 0, 0, 0).getTime();
  const p1 = new Date(parseDateTextToTimestamp('04 Dec 2026, 03:22 pm', ref, ref));
  assert.equal(p1.getFullYear(), 2026);
  assert.equal(p1.getMonth(), 11);
  assert.equal(p1.getDate(), 4);
  assert.equal(p1.getHours(), 15);

  const p2 = new Date(parseDateTextToTimestamp('Nov 21, 2026 09:15 am', ref, ref));
  assert.equal(p2.getFullYear(), 2026);
  assert.equal(p2.getMonth(), 10);
  assert.equal(p2.getDate(), 21);
});

test('parseUpiNotification: parses GPay/PhonePe, ignores promos, buckets <=100 uncategorized into micro_upi', () => {
  const now = Date.now();

  const gpay = parseUpiNotification({
    packageName: 'com.google.android.apps.nbu.paisa.user',
    title: 'Google Pay',
    text: 'Paid ₹45 to Local Xerox Shop',
    timestamp: now,
  });
  assert.ok(gpay);
  if (!gpay) return;
  assert.equal(gpay.amount, 45);
  assert.equal(gpay.type, 'expense');
  assert.equal(gpay.sourceApp, 'GPay');
  assert.equal(gpay.categoryId, 'micro_upi');

  const phonepe = parseUpiNotification({
    packageName: 'com.phonepe.app',
    title: 'PhonePe',
    text: 'Payment of ₹180 to Swiggy successful',
    timestamp: now,
  });
  assert.ok(phonepe);
  if (!phonepe) return;
  assert.equal(phonepe.amount, 180);
  assert.equal(phonepe.categoryId, 'food');

  const promo = parseUpiNotification({
    packageName: 'com.google.android.apps.nbu.paisa.user',
    title: 'Google Pay',
    text: 'You won a scratch card! Get cashback up to ₹100',
    timestamp: now,
  });
  assert.equal(promo, null);
});

test('isDuplicateAutoExpense: deduplicates GPay + Bank SMS within 3 minutes', () => {
  const t0 = Date.now();
  const existing = [
    {
      id: 'exp-1',
      type: 'expense' as const,
      amount: 45,
      categoryId: 'micro_upi',
      merchant: 'Ramesh Tea Stall',
      note: 'GPay auto-captured',
      timestamp: t0,
      isMicroUpi: true,
    },
  ];

  const smsDup = parseUpiNotification({
    packageName: 'com.google.android.apps.messaging',
    title: 'HDFC Bank',
    text: 'A/C X7890 debited by Rs 45.00 to VPA rameshtea@okaxis.',
    timestamp: t0 + 45_000,
  });
  assert.ok(smsDup);
  if (!smsDup) return;
  assert.equal(isDuplicateAutoExpense(smsDup, existing), true);

  const differentAmt = parseUpiNotification({
    packageName: 'com.google.android.apps.nbu.paisa.user',
    title: 'Google Pay',
    text: 'Paid ₹60 to Metro Station',
    timestamp: t0 + 45_000,
  });
  assert.ok(differentAmt);
  if (!differentAmt) return;
  assert.equal(isDuplicateAutoExpense(differentAmt, existing), false);
});

test('merchantMatcher: normalizes UPI narrations and matches similar transactions', () => {
  assert.equal(normalizeVendorKey('UPI/DR/123456/GOLD PURCHASED'), 'gold purchased');
  assert.equal(areVendorsSimilar('UPI/DR/998877/GOLD PURCHASED', 'Gold Purchased'), true);
  assert.equal(
    isSimilarTransaction(
      { id: '1', type: 'expense', merchant: 'Gold Purchased', note: 'UPI/DR/12345/GOLD PURCHASED' },
      { id: '2', type: 'expense', merchant: 'GOLD PURCHASED', note: '' }
    ),
    true
  );
  assert.equal(isSameDay(Date.now(), Date.now()), true);
});
