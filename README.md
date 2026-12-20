# nextcron

You paste a cron expression into a server, wait a day, and wonder why nothing ran. `nextcron`
shows the next times it will actually fire, in UTC, so you can check before deploying.

## Usage

```bash
npm install && npm run build && npm link   # gives you the `nextcron` command
```

```bash
$ nextcron "*/15 9-17 * * 1-5" -n 3 --from 2026-12-18T17:50:00Z
2026-12-21 09:00 UTC
2026-12-21 09:15 UTC
2026-12-21 09:30 UTC
```

- default count is 5, default start is now
- `-n <count>` — how many runs to print
- `--from <ISO time>` — assume "now" is this time (always printed in UTC)
- exit 1 — bad expression, or the expression can never match within 5 years
- exit 2 — bad arguments (usage on stderr)

Supported field syntax: `*`, numbers, ranges `a-b`, steps `*/n`, `a-b/n`, `a/n` (from `a` to the
field max), commas, and weekday `7` as Sunday. Standard cron semantics: when both day-of-month
and day-of-week are restricted, either one matching fires the job. Cron runs in UTC.

## Design decisions

- **UTC only, no timezone flag.** Every cron daemon disagrees about local time and DST; printing
  UTC makes the output a fact you can compare with `date -u`, and one code path instead of a tz
  library. Convert in your head or at the call site (`TZ=Asia/Jakarta nextcron ...` does not
  change the output; read the UTC times as UTC).
- **Minute scan, not a field-jumping scheduler.** Stepping one minute at a time and testing the
  sets is about 10 lines, obviously correct, and fast enough for a CLI; a jumping algorithm
  would be 5x the code to save milliseconds nobody notices.
- **Errors are thrown from `parseCron` / `nextRuns`.** The CLI is a thin wrapper that maps them
  to exit codes, so the library is usable in scripts without parsing log lines.

## Limits

- No timezone or DST handling; everything is UTC.
- No macros (`@daily`, `@reboot`), no names (`MON`, `JAN`), no `L`/`W`/`#`/`?` syntax, no
  seconds field. Those are rejected, not silently ignored.
- A match must occur within 5 years of `--from`; otherwise it throws instead of searching forever
  (e.g. `0 0 31 2 *`).

## Development

```bash
npm ci
npm run gate   # tsc --noEmit + build + vitest
```

Local gate only; there is no hosted CI. Optional pre-push hook: `git config core.hooksPath .githooks`.

MIT © Aditya Jauhari Kazindar
