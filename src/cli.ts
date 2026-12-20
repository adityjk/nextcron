#!/usr/bin/env node
import { nextRuns, parseCron } from './cron.js';

const usage = () => {
  console.error('usage: nextcron "<5-field cron>" [-n count] [--from ISO-UTC]');
  process.exit(2);
};

const args = process.argv.slice(2);
const positional: string[] = [];
let count = 5;
let from = new Date();

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '-n') count = Number(args[++i]);
  else if (arg === '--from') from = new Date(args[++i] ?? '');
  else if (arg.startsWith('-')) usage();
  else positional.push(arg);
}

const expr = positional.join(' ');
if (expr === '' || !Number.isInteger(count) || count < 1 || Number.isNaN(from.getTime())) usage();

const pad = (n: number) => String(n).padStart(2, '0');
const format = (d: Date) =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;

try {
  for (const run of nextRuns(parseCron(expr), from, count)) console.log(format(run));
} catch (err) {
  console.error(`nextcron: ${(err as Error).message}`);
  process.exit(1);
}
