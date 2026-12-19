# Playwright + TypeScript + AI: QA starter

[![Playwright tests](https://github.com/aashu24ahuja/playwright-ai-qa-starter/actions/workflows/playwright.yml/badge.svg)](https://github.com/aashu24ahuja/playwright-ai-qa-starter/actions/workflows/playwright.yml)
![Playwright](https://img.shields.io/badge/Playwright-1.63-2EAD33?logo=playwright&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

A production-style test automation framework you can clone and run in two minutes, then copy into your own project.

It shows how a modern QA team works: **UI, API, accessibility and network tests in one suite**, clean page objects, test data builders, CI on every push, and **AI that helps design tests and triage failures**, without making the suite depend on AI.

Built by [Ashish Ahuja](https://ashishahuja.pro), QA leader and corporate trainer. I use this repo in my Playwright and AI-first QA workshops.

![The demo app used as the system under test](docs/images/qa-shop-cart.png)

## Quick start

You need Node.js 20 or newer.

```bash
git clone https://github.com/aashu24ahuja/playwright-ai-qa-starter.git
cd playwright-ai-qa-starter
npm install
npx playwright install chromium
npm test
```

That's it. Playwright starts the bundled demo shop, runs 35 tests across API, desktop and mobile, and writes an HTML report (`npm run report`).

No external website, no test account to request, no flaky third-party dependency. Everything runs on your machine and in CI the same way.

## What's inside

| Area | What it demonstrates | Where |
| --- | --- | --- |
| **UI tests** | Login, cart, coupons and checkout journeys with role-based locators and web-first assertions | `tests/ui/` |
| **API tests** | Contract checks, pricing rules, negative cases as data tables, and an access-control test | `tests/api/` |
| **Accessibility** | Automated WCAG 2.1 AA scans with axe, plus a keyboard-only checkout | `tests/a11y/` |
| **Network control** | Mocking a 500 and a 503 to test error and retry states without breaking a real server | `tests/ui/network.spec.ts`, `tests/ui/checkout.spec.ts` |
| **Page objects** | Small classes that expose locators and user-level actions, nothing more | `src/pages/` |
| **Fixtures** | `signedInPage` logs in through the API and seeds the session: no slow UI login before every test | `src/fixtures/test.ts` |
| **Test data builders** | `aShipping({ pincode: '12AB' })`: defaults for everything, override only what the test is about | `src/data/builders.ts` |
| **Tags and priorities** | `@smoke`, `@P0`/`@P1`/`@P2`, `@security`: run the right slice at the right time | every spec |
| **Mobile** | Smoke journeys re-run on a Pixel 7 profile | `playwright.config.ts` |
| **CI** | GitHub Actions: type-check, test, upload traces, and post an AI triage summary when something fails | `.github/workflows/` |
| **AI test design** | User story in, prioritised test cases and a spec skeleton out | `ai/generate-tests.ts` |
| **AI failure triage** | Red build in, "product bug / test bug / flaky / environment" plus next step out | `ai/triage-failures.ts` |

## How it fits together

```mermaid
flowchart LR
  story[User story] -->|ai:generate| design[Test design + spec draft]
  design -->|engineer reviews| specs[tests/ui · api · a11y]
  specs --> fixtures[Fixtures + page objects + data builders]
  fixtures --> app[(QA Shop demo app)]
  specs --> ci[GitHub Actions]
  ci -->|on failure| triage[ai:triage summary]
  ci --> report[HTML report + traces]
```

## AI-assisted QA

The AI scripts follow one rule: **AI drafts, engineers decide.** Nothing generated runs or merges automatically, and both scripts work without an API key.

### 1. Design tests from a user story (shift-left)

```bash
npm run ai:generate -- examples/user-stories/checkout-coupon.md
```

Sends the story plus this repo's real page-object code to an LLM and gets back:

- a prioritised test design table (P0/P1/P2, UI vs API, boundaries and abuse cases the story forgot);
- a Playwright spec where P0 cases are implemented and the rest are `test.fixme()` placeholders;
- questions for the product owner where the story is ambiguous.

Output goes to `ai/output/` for review. See [an example of the output](examples/generated/checkout-coupon.example.md).

### 2. Triage a failed run

```bash
npm test            # writes test-results/results.json
npm run ai:triage   # writes test-results/triage.md
```

Each failure is labelled **product bug, test bug, flaky or environment**, with the evidence and a next step. In CI, the summary appears on the job page so nobody has to read raw logs to decide whether a red build blocks a release.

### Turning AI on

Copy `.env.example` and set `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`). Choose a model with `AI_MODEL`. Without a key, `ai:generate` saves the exact prompt it would send and `ai:triage` uses built-in rules. The provider code is one small file (`ai/llm.ts`), so pointing it at your company's approved AI gateway is a few lines.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Full suite: API, desktop Chromium, mobile smoke |
| `npm run test:smoke` | Only `@smoke` tests: the release gate, in seconds |
| `npm run test:api` | API tests only, no browser |
| `npm run test:ui` | Desktop and mobile UI tests |
| `npm run test:headed` | Watch the browser while tests run |
| `npx playwright test --grep @P0` | Only release-blocking tests |
| `npm run report` | Open the last HTML report |
| `npm run typecheck` | Strict TypeScript check |
| `npm run app` | Start the demo shop on http://localhost:4173 |

Demo logins: `standard@qa.shop` / `Test@123` (and `locked@qa.shop` for the locked-account case). Coupons: `QA10`, `SHIPIT20`.

Run against another environment with `BASE_URL=https://staging.example.com npm test`.

## Project structure

```text
├── demo-app/              QA Shop: a tiny, dependency-free app (UI + REST API) to test against
├── src/
│   ├── pages/             Page objects
│   ├── api/               Typed API client used for fast test setup and API tests
│   ├── fixtures/          Custom Playwright fixtures (signedInPage, api, page objects)
│   └── data/              Users and test data builders
├── tests/
│   ├── ui/                Browser journeys
│   ├── api/               REST API tests
│   └── a11y/              Accessibility tests
├── ai/
│   ├── llm.ts             Provider-agnostic LLM call (Anthropic / OpenAI / offline)
│   ├── generate-tests.ts  Story → test design + spec draft
│   ├── triage-failures.ts Failed run → categorised triage report
│   └── prompts/           The prompts, kept as plain Markdown so the team can improve them
├── examples/              A sample user story and an example of generated output
└── docs/                  Selenium-to-Playwright guide, flaky test playbook
```

## Principles behind the code

1. **Test the rule once, at the lowest layer.** Pricing and validation rules live in API tests. The UI suite covers journeys a user actually takes.
2. **Locators a user would recognise.** `getByRole('button', { name: 'Place order' })`, not `div.btn-primary:nth-child(3)`.
3. **No sleeps.** Every wait is an assertion on the state you expect.
4. **Every test sets up its own world.** Unique data per test, so the suite runs in any order and in parallel. Checked with `--repeat-each=3 --workers=3`: 105 of 105 passed.
5. **Don't trust the UI alone.** The end-to-end checkout test confirms the order through the API too.
6. **AI is an assistant, not a dependency.** The pipeline works the same with no key.

## Guides

- [Moving from Selenium to Playwright](docs/selenium-to-playwright.md): what changes, a locator cheat sheet and a migration plan that works.
- [Flaky test playbook](docs/flaky-test-playbook.md): a 5-step routine, common causes and fixes, and metrics worth tracking.

## Training and consulting

I help QA teams move from manual testing to automation to AI-first, with hands-on workshops built on repos like this one: Playwright with TypeScript, API testing, Selenium-to-Playwright migration, and AI across the testing lifecycle.

**[ashishahuja.pro](https://ashishahuja.pro)** · [LinkedIn](https://www.linkedin.com/in/aashu24ahuja/) · aashu24ahuja@gmail.com

If this repo helped you, a ⭐ helps others find it.

## License

[MIT](LICENSE) © Ashish Ahuja
