# Moving from Selenium to Playwright

A practical guide for teams with an existing Selenium (Java, Python or C#) suite. The goal is not to rewrite everything in one go: it is to stop the flakiness tax and ship new tests faster.

## What actually changes

| Selenium habit | Playwright equivalent | Why it matters |
| --- | --- | --- |
| `WebDriverWait` + `ExpectedConditions` everywhere | Nothing: actions and `expect` auto-wait | Most "flaky" Selenium tests are missing or wrong waits |
| `Thread.sleep(2000)` | Never needed; use web-first assertions | Fixed sleeps are slow when the app is fast and fail when it is slow |
| XPath / CSS selectors | `getByRole`, `getByLabel`, `getByTestId` | Tests read like the UI and survive markup refactors |
| Driver binaries and grid setup | `npx playwright install` | No version-matching between browser and driver |
| Screenshots on failure via listeners | `trace: 'retain-on-failure'` | A trace is a full replay: DOM, network, console, each step |
| Separate REST Assured / requests project for API tests | `request` fixture in the same suite | One framework, one report, shared test data |
| Login through the UI before every test | Log in through the API, seed the session (see `signedInPage` fixture) | Saves seconds per test, removes a common failure point |
| TestNG / pytest parallel config | `fullyParallel: true` | Each test gets a fresh, isolated browser context |

## Locator translation cheat sheet

```text
By.id("email")                                  -> page.getByLabel('Email')
By.xpath("//button[text()='Sign in']")          -> page.getByRole('button', { name: 'Sign in' })
By.cssSelector("[data-test='cart-count']")      -> page.getByTestId('cart-count')
By.linkText("Products")                         -> page.getByRole('link', { name: 'Products' })
driver.findElements(By.css(".row")).size()      -> await expect(page.getByTestId('cart-row')).toHaveCount(2)
```

If an element has no accessible name or label, that is often an accessibility bug in the app. Fixing it helps users and makes the test simpler.

## A migration plan that works

1. **Freeze, don't delete.** Keep the Selenium suite running in CI. New tests go to Playwright from day one.
2. **Port the smoke suite first.** The 10 to 20 journeys that block a release. This gives fast feedback and builds the team's confidence.
3. **Move rules down to the API layer.** Many Selenium UI tests only check a business rule. Port those as API tests: 10 to 100 times faster.
4. **Port by pain.** Next, move the tests that flake most or cost the most to maintain. Leave stable, rarely-touched tests for last, or retire them.
5. **Switch off Selenium** once the Playwright suite covers the same risks (not the same test count).

## Common traps

- Translating line by line, waits included. Delete the waits and let Playwright's auto-waiting do its job.
- One giant page object per page. Keep page objects small and expose locators plus a few user-level actions.
- Sharing state between tests. Each test must set up its own data so it can run alone and in parallel.
- Running everything on every commit. Tag tests (`@smoke`, `@P0`) and run the right slice at the right time.
