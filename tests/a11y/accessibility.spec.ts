import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from '@fixtures';
import { products } from '@data/builders';

// Automated checks catch roughly a third of accessibility issues; they are a floor, not a ceiling.
const scan = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']);

test.describe('Accessibility (WCAG 2.1 AA)', () => {
  test('sign-in page has no detectable violations', { tag: '@P1' }, async ({ loginPage, page }) => {
    await loginPage.goto();
    const results = await scan(page).analyze();
    expect(results.violations).toEqual([]);
  });

  test('products and cart pages have no detectable violations', { tag: '@P1' }, async ({ signedInPage, cartPage, page }) => {
    expect((await scan(page).analyze()).violations).toEqual([]);

    await signedInPage.addToCart(products.keyboard.name);
    await cartPage.goto();
    expect((await scan(page).analyze()).violations).toEqual([]);
  });

  test('checkout can be completed with the keyboard alone', { tag: '@P2' }, async ({ signedInPage, cartPage, checkoutPage, page }) => {
    await signedInPage.addToCart(products.keyboard.name);
    await cartPage.goto();
    await cartPage.checkout.click();

    await checkoutPage.fullName.focus();
    await page.keyboard.type('Keyboard Only');
    await page.keyboard.press('Tab');
    await page.keyboard.type('12 Example Street');
    await page.keyboard.press('Tab');
    await page.keyboard.type('400001');
    await page.keyboard.press('Enter');

    await checkoutPage.expectConfirmed();
  });
});
