export interface Cron {
  minutes: Set<number>;
  hours: Set<number>;
  days: Set<number>;
  months: Set<number>;
  weekdays: Set<number>;
  allDays: boolean;
  allWeekdays: boolean;
}

const BOUNDS: ReadonlyArray<readonly [number, number]> = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 6],
];

const MINUTE = 60_000;
const DAY = 86_400_000;
export const MAX_YEARS = 5;

export function parseCron(expr: string): Cron {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) throw new Error(`expected 5 fields, got ${fields.length}`);
  const sets = fields.map((field, i) => {
    const [min, max] = BOUNDS[i];
    // weekday 7 is an alias for Sunday
    const top = i === 4 ? 7 : max;
    const values = parseField(field, min, top);
    return new Set(i === 4 ? [...values].map((v) => (v === 7 ? 0 : v)) : values);
  });
  return {
    minutes: sets[0],
    hours: sets[1],
    days: sets[2],
    months: sets[3],
    weekdays: sets[4],
    allDays: fields[2] === '*',
    allWeekdays: fields[4] === '*',
  };
}

function parseField(field: string, min: number, max: number): Set<number> {
  const out = new Set<number>();
  for (const part of field.split(',')) {
    const [base, stepText, ...extra] = part.split('/');
    if (extra.length > 0 || base === '') throw new Error(`invalid field "${field}"`);
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) throw new Error(`invalid step in "${field}"`);
    let from: number;
    let to: number;
    if (base === '*') {
      from = min;
      to = max;
    } else if (base.includes('-')) {
      const [a, b] = base.split('-').map(Number);
      if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error(`invalid range in "${field}"`);
      from = a;
      to = b;
    } else {
      from = Number(base);
      if (!Number.isInteger(from)) throw new Error(`invalid value in "${field}"`);
      // "5/15" means from 5 to the end of the range, every 15
      to = stepText === undefined ? from : max;
    }
    if (from < min || to > max || from > to) throw new Error(`out of range in "${field}"`);
    for (let v = from; v <= to; v += step) out.add(v);
  }
  return out;
}

export function nextRuns(cron: Cron, from: Date, count: number, years = MAX_YEARS): Date[] {
  const out: Date[] = [];
  const end = from.getTime() + years * 365.25 * DAY;
  // strictly after `from`, rounded up to the next whole minute
  for (let t = Math.floor(from.getTime() / MINUTE) * MINUTE + MINUTE; t <= end; t += MINUTE) {
    if (matches(cron, new Date(t))) out.push(new Date(t));
    if (out.length === count) return out;
  }
  throw new Error(`no match within ${years} years (found ${out.length} of ${count})`);
}

function matches(c: Cron, d: Date): boolean {
  if (!c.minutes.has(d.getUTCMinutes())) return false;
  if (!c.hours.has(d.getUTCHours())) return false;
  if (!c.months.has(d.getUTCMonth() + 1)) return false;
  // standard cron: if both day fields are restricted, either one matching is enough
  if (c.allDays && c.allWeekdays) return true;
  const dayOk = c.days.has(d.getUTCDate());
  const dowOk = c.weekdays.has(d.getUTCDay());
  if (c.allDays) return dowOk;
  if (c.allWeekdays) return dayOk;
  return dayOk || dowOk;
}
