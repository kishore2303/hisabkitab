export function formatCurrency(amount: number, symbol: string = '₹'): string {
  // Format Indian numbering (e.g. 1,50,000) or standard
  const parts = amount.toFixed(amount % 1 === 0 ? 0 : 2).split('.');
  let integerPart = parts[0];
  const decimalPart = parts.length > 1 ? '.' + parts[1] : '';

  if (symbol === '₹') {
    // Indian formatting
    const lastThree = integerPart.substring(integerPart.length - 3);
    const otherNumbers = integerPart.substring(0, integerPart.length - 3);
    if (otherNumbers !== '') {
      integerPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
    }
  } else {
    // International standard formatting
    integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  return `${symbol}${integerPart}${decimalPart}`;
}

export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  const timeStr = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  if (isToday) return `Today, ${timeStr}`;
  if (isYesterday) return `Yesterday, ${timeStr}`;

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${date.getDate()} ${monthNames[date.getMonth()]}, ${timeStr}`;
}

export function isSameDay(t1: number, t2: number): boolean {
  const d1 = new Date(t1);
  const d2 = new Date(t2);
  return (
    d1.getDate() === d2.getDate() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getFullYear() === d2.getFullYear()
  );
}

export function isCurrentWeek(timestamp: number): boolean {
  const now = new Date();
  const date = new Date(timestamp);
  const firstDayOfWeek = new Date(now);
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday start
  firstDayOfWeek.setDate(diff);
  firstDayOfWeek.setHours(0, 0, 0, 0);

  return date.getTime() >= firstDayOfWeek.getTime();
}

export function isCurrentMonth(timestamp: number): boolean {
  const now = new Date();
  const date = new Date(timestamp);
  return (
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function applyTimeString(date: Date, timeStr?: string): void {
  if (!timeStr) return;
  const m = timeStr.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return;
  let hours = parseInt(m[1], 10);
  const mins = parseInt(m[2], 10);
  const secs = m[3] ? parseInt(m[3], 10) : 0;
  const meridiem = m[4]?.toLowerCase();
  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  date.setHours(hours, mins, secs, 0);
}

/**
 * Parses extracted UPI / bank statement date strings into accurate Unix timestamps (ms).
 * Handles Indian DD/MM/YY(YY), named months ("Nov 21, 2026 03:22 pm", "14 Nov"),
 * and relative strings ("13 hours ago", "1 day ago", "Yesterday, 07:45 PM") anchored
 * to `referenceTimestamp` (defaults to Date.now(), or the screenshot's capture date).
 */
export function parseDateTextToTimestamp(
  dateText?: string,
  fallbackTimestamp: number = Date.now(),
  referenceTimestamp: number = Date.now()
): number {
  if (!dateText || !dateText.trim()) return fallbackTimestamp;
  const raw = dateText.trim();
  const lower = raw.toLowerCase();
  const refDate = new Date(referenceTimestamp);

  // 1. Relative: "just now", "X mins/hours/days/weeks ago"
  if (lower.includes('just now')) return refDate.getTime();
  const relMatch = lower.match(
    /\b(\d+)\s*(sec|second|min|minute|hour|hr|day|week|month)s?\s*ago\b/i
  );
  if (relMatch) {
    const val = parseInt(relMatch[1], 10);
    const unit = relMatch[2].toLowerCase();
    const msPerUnit: Record<string, number> = {
      sec: 1000,
      second: 1000,
      min: 60_000,
      minute: 60_000,
      hour: 3_600_000,
      hr: 3_600_000,
      day: 86_400_000,
      week: 7 * 86_400_000,
      month: 30 * 86_400_000,
    };
    return refDate.getTime() - val * (msPerUnit[unit] || 86_400_000);
  }

  // 2. "Today" / "Yesterday" with optional time
  if (lower.includes('today') || lower.includes('yesterday')) {
    const d = new Date(refDate);
    if (lower.includes('yesterday')) d.setDate(d.getDate() - 1);
    d.setHours(12, 0, 0, 0);
    applyTimeString(d, raw);
    return d.getTime();
  }

  // 3. "DD Month [YYYY] [time]" e.g. "14 Nov 2026, 11:20 am", "04 Oct, 2026", "14 Nov, 01:15 PM"
  // Checked BEFORE "Month DD" so "14 Nov 2026" never matches "Nov 20" from "2026".
  const dmyTextMatch = raw.match(
    /\b(\d{1,2})\s+([a-z]{3,9}),?(?:\s+(\d{4}))?(?=\s|,|$)(.*)$/i
  );
  if (dmyTextMatch && MONTH_MAP[dmyTextMatch[2].toLowerCase()] !== undefined) {
    const day = parseInt(dmyTextMatch[1], 10);
    const month = MONTH_MAP[dmyTextMatch[2].toLowerCase()];
    const hasExplicitYear = Boolean(dmyTextMatch[3]);
    const year = hasExplicitYear ? parseInt(dmyTextMatch[3], 10) : refDate.getFullYear();
    const d = new Date(year, month, day, 12, 0, 0, 0);
    if (!hasExplicitYear && d.getTime() > refDate.getTime() + 2 * 86_400_000) {
      d.setFullYear(d.getFullYear() - 1);
    }
    applyTimeString(d, dmyTextMatch[4]);
    return d.getTime();
  }

  // 4. "Month DD, YYYY [time]" e.g. "Nov 21, 2026 03:22 pm"
  const mdyMatch = raw.match(
    /\b([a-z]{3,9})\s+(\d{1,2})(?=\s|,|$),?(?:\s*(\d{4}))?(.*)$/i
  );
  if (mdyMatch && MONTH_MAP[mdyMatch[1].toLowerCase()] !== undefined) {
    const month = MONTH_MAP[mdyMatch[1].toLowerCase()];
    const day = parseInt(mdyMatch[2], 10);
    const hasExplicitYear = Boolean(mdyMatch[3]);
    const year = hasExplicitYear ? parseInt(mdyMatch[3], 10) : refDate.getFullYear();
    const d = new Date(year, month, day, 12, 0, 0, 0);
    if (!hasExplicitYear && d.getTime() > refDate.getTime() + 2 * 86_400_000) {
      d.setFullYear(d.getFullYear() - 1);
    }
    applyTimeString(d, mdyMatch[4]);
    return d.getTime();
  }

  // 5. Indian numeric DD/MM/YY or DD/MM/YYYY e.g. "01/11/26", "04-11-2026"
  const dmyNumMatch = raw.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})(.*)$/);
  if (dmyNumMatch) {
    const day = parseInt(dmyNumMatch[1], 10);
    const month = parseInt(dmyNumMatch[2], 10) - 1;
    let year = parseInt(dmyNumMatch[3], 10);
    if (year < 100) year += 2000;
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      const d = new Date(year, month, day, 12, 0, 0, 0);
      applyTimeString(d, dmyNumMatch[4]);
      return d.getTime();
    }
  }

  return fallbackTimestamp;
}

export function isRelativeDateText(dateText?: string): boolean {
  if (!dateText) return false;
  const l = dateText.toLowerCase();
  return (
    l.includes('ago') ||
    l.includes('today') ||
    l.includes('yesterday') ||
    l.includes('just now')
  );
}

export function formatShortDate(timestamp: number): string {
  const d = new Date(timestamp);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}
