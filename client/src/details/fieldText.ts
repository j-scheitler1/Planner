/** Conversions between typed text and stored values. Parsers return null for invalid text. */

const COST_PATTERN = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

export function parseCostCents(text: string): number | null {
  const match = COST_PATTERN.exec(text.trim());
  if (!match) return null;
  const [, dollars = '', cents = ''] = match;
  return Number(dollars.replaceAll(',', '')) * 100 + Number(cents.padEnd(2, '0'));
}

export function formatCost(costCents: number): string {
  return (costCents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: costCents % 100 === 0 ? 0 : 2,
  });
}

const MINUTES_PER_UNIT = { week: 7 * 24 * 60, day: 24 * 60, hour: 60, minute: 1 };

type TimeUnit = keyof typeof MINUTES_PER_UNIT;

const TIME_UNIT_NAMES: Record<TimeUnit, string[]> = {
  week: ['weeks', 'wks'],
  day: ['days'],
  hour: ['hours', 'hrs'],
  minute: ['minutes', 'mins'],
};

/** Reads times such as "45 min", "1.5 hours" or "2 days 3 hr". A number alone means hours. */
export function parseDurationMinutes(text: string): number | null {
  const trimmed = text.trim().toLowerCase();
  if (!/^(\d+(\.\d+)?\s*[a-z]*\s*)+$/.test(trimmed)) return null;
  let minutes = 0;
  for (const [, amount, unitText] of trimmed.matchAll(/(\d+(?:\.\d+)?)\s*([a-z]*)/g)) {
    const unit = unitText ? findTimeUnit(unitText) : 'hour';
    if (!unit) return null;
    minutes += Number(amount) * MINUTES_PER_UNIT[unit];
  }
  return Math.round(minutes);
}

/** Accepts any beginning of a unit's name, so half-typed words aren't reported as mistakes. */
function findTimeUnit(text: string): TimeUnit | undefined {
  const units = Object.keys(TIME_UNIT_NAMES) as TimeUnit[];
  return units.find((unit) => TIME_UNIT_NAMES[unit].some((name) => name.startsWith(text)));
}

export function formatDuration(durationMinutes: number): string {
  const days = Math.floor(durationMinutes / MINUTES_PER_UNIT.day);
  const hours = Math.floor((durationMinutes % MINUTES_PER_UNIT.day) / MINUTES_PER_UNIT.hour);
  const minutes = durationMinutes % MINUTES_PER_UNIT.hour;
  return [
    days > 0 && `${days} ${days === 1 ? 'day' : 'days'}`,
    hours > 0 && `${hours} hr`,
    minutes > 0 && `${minutes} min`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Totals stay in hours, however long, so that months are easy to compare. */
export function formatHours(durationMinutes: number): string {
  const hours = durationMinutes / MINUTES_PER_UNIT.hour;
  return `${hours.toLocaleString('en-US', { maximumFractionDigits: 1 })} hr`;
}

export function parseWholeNumber(text: string): number | null {
  return /^\d+$/.test(text.trim()) ? Number(text) : null;
}

/** Accepts addresses typed without https://, as people usually do. */
export function parseLink(text: string): string | null {
  const trimmed = text.trim();
  const address = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (/\s/.test(trimmed) || !URL.canParse(address)) return null;
  const url = new URL(address);
  const looksReal = url.hostname.includes('.') && /^https?:$/.test(url.protocol);
  return looksReal ? address : null;
}

export function describeLink(link: string): string {
  const { hostname, pathname } = new URL(link);
  const path = pathname === '/' ? '' : pathname;
  return hostname.replace(/^www\./, '') + path;
}
