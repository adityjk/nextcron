import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nextRuns, parseCron } from '../src/cron.js';

const CLI = join(import.meta.dirname, '..', 'dist', 'cli.js');
const iso = (d: Date) => d.toISOString();

describe('parseCron', () => {
  it('rejects wrong field count, bad values and out-of-range numbers', () => {
    expect(() => parseCron('* * * *')).toThrow(/5 fields/);
    expect(() => parseCron('60 * * * *')).toThrow(/out of range/);
    expect(() => parseCron('* 24 * * *')).toThrow(/out of range/);
    expect(() => parseCron('* * * * MON')).toThrow(/invalid value/);
    expect(() => parseCron('*/0 * * * *')).toThrow(/invalid step/);
    expect(() => parseCron('5-2 * * * *')).toThrow(/out of range/);
  });
});

describe('nextRuns', () => {
  it('steps by minutes inside hours on weekdays and skips the weekend', () => {
    const cron = parseCron('*/15 9-17 * * 1-5');
    // Friday 2026-12-18 17:50 UTC; 17:45 already passed, next weekday slot is Monday 09:00
    const runs = nextRuns(cron, new Date('2026-12-18T17:50:00Z'), 3);
    expect(runs.map(iso)).toEqual([
      '2026-12-21T09:00:00.000Z',
      '2026-12-21T09:15:00.000Z',
      '2026-12-21T09:30:00.000Z',
    ]);
  });

  it('is strictly after the given time', () => {
    const runs = nextRuns(parseCron('0 * * * *'), new Date('2026-12-20T10:00:00Z'), 2);
    expect(runs.map(iso)).toEqual(['2026-12-20T11:00:00.000Z', '2026-12-20T12:00:00.000Z']);
  });

  it('treats day-of-month and day-of-week as OR when both are restricted', () => {
    // Sundays and the 1st of the month; 2026-12-01 is a Tuesday
    const runs = nextRuns(parseCron('0 0 1 * 0'), new Date('2026-12-01T00:00:00Z'), 5);
    expect(runs.map(iso)).toEqual([
      '2026-12-06T00:00:00.000Z',
      '2026-12-13T00:00:00.000Z',
      '2026-12-20T00:00:00.000Z',
      '2026-12-27T00:00:00.000Z',
      '2027-01-01T00:00:00.000Z',
    ]);
  });

  it('accepts weekday 7 as Sunday, lists and stepped ranges', () => {
    // Sunday 2026-12-27 08:31 UTC: the Sunday slots are done, next hit is the 1st
    const runs = nextRuns(parseCron('0-30/10 8 1,15 * 7'), new Date('2026-12-27T08:31:00Z'), 4);
    expect(runs.map(iso)).toEqual([
      '2027-01-01T08:00:00.000Z',
      '2027-01-01T08:10:00.000Z',
      '2027-01-01T08:20:00.000Z',
      '2027-01-01T08:30:00.000Z',
    ]);
  });

  it('throws when the expression can never match', () => {
    expect(() => nextRuns(parseCron('0 0 31 2 *'), new Date('2026-12-20T00:00:00Z'), 1, 1)).toThrow(
      /no match within 1 years/,
    );
  });
});

describe('cli', () => {
  it('prints formatted UTC times and exits 1 on a bad expression', () => {
    const out = execFileSync('node', [CLI, '0 9 * * 1-5', '-n', '2', '--from', '2026-12-18T16:00:00Z'], {
      encoding: 'utf8',
    });
    expect(out).toBe('2026-12-21 09:00 UTC\n2026-12-22 09:00 UTC\n');
    expect(() => execFileSync('node', [CLI, '99 * * * *'], { encoding: 'utf8', stdio: 'pipe' })).toThrow();
  });
});
