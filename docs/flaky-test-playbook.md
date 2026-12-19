# Flaky test playbook

A flaky test passes and fails on the same code. Left alone, it teaches the team to ignore red builds, which is worse than having no test.

## The 5-step routine

1. **Confirm it is flaky.** Run it many times in isolation and in parallel:
   ```bash
   npx playwright test tests/ui/checkout.spec.ts --repeat-each=20 --workers=4
   ```
2. **Open the trace** of a failing run (`npx playwright show-trace <trace.zip>`). Compare the DOM snapshot at the failing step with a passing run.
3. **Classify the cause** using the table below.
4. **Fix the cause, not the symptom.** Adding a retry or a longer timeout is a last resort, and only with a ticket and an owner.
5. **Quarantine if you cannot fix it today.** Tag it `@quarantine`, exclude it from the gating run with `--grep-invert @quarantine`, and set a date to fix or delete it.

## Common causes and fixes

| Symptom in the trace | Usual cause | Fix |
| --- | --- | --- |
| Clicked before the page was ready | Manual `waitForTimeout`, or asserting with `isVisible()` (no waiting) | Use web-first assertions: `await expect(locator).toBeVisible()` |
| Passes alone, fails in parallel | Tests share data (same user cart, same record) | Create unique data per test (see `src/data/builders.ts`) |
| Fails on the first run of the day | Cold start, cache, or a test depending on seed data | Set up state through the API in the test or a fixture |
| Fails only in CI | Smaller CPU, different timezone or locale, no fonts | Pin `timezoneId` / `locale` in config; compare CI and local traces |
| Wrong element clicked | Locator matches more than one element | Use role + name, or scope: `card.getByRole('button', …)` |
| Random 500s from a third-party service | Real network dependency | Mock it with `page.route` (see `tests/ui/network.spec.ts`) |
| Animation or toast covers a button | UI transition in progress | Assert the final state first; disable animations in test env |

## Make the triage fast

`npm run ai:triage` reads the JSON report and labels each failure as a product bug, test bug, flaky test or environment problem, with a suggested next step. In CI the summary appears on the job page, so nobody has to dig through logs to decide whether a red build blocks the release.

## Metrics worth tracking

- **Flake rate:** tests that passed on retry ÷ total test runs, per week. Aim for well under 1%.
- **Time to fix a flaky test:** quarantined tests older than two weeks should be fixed or deleted.
- **Top 5 flakiest tests:** reviewed in the team's weekly quality meeting.
