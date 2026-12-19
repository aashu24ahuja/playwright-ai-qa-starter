import { test, expect } from '@fixtures';
import { users } from '@data/users';

test.describe('Login', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test('a registered user can sign in', { tag: ['@smoke', '@P0'] }, async ({ loginPage, productsPage, page }) => {
    await loginPage.login(users.standard);

    await expect(page).toHaveURL(/#\/products$/);
    await expect(productsPage.heading('Products')).toBeVisible();
    await expect(page.getByText(`Welcome, ${users.standard.name}`)).toBeVisible();
  });

  test('a wrong password shows a clear error', { tag: '@P1' }, async ({ loginPage }) => {
    await loginPage.login({ ...users.standard, password: 'not-the-password' });

    await expect(loginPage.error).toHaveText('Invalid email or password');
  });

  test('a locked account cannot sign in', { tag: '@P1' }, async ({ loginPage }) => {
    await loginPage.login(users.locked);

    await expect(loginPage.error).toHaveText(/account is locked/i);
  });

  test('guests are sent to sign in before seeing the cart', { tag: '@P1' }, async ({ page }) => {
    await page.goto('/#/cart');

    await expect(page).toHaveURL(/#\/login$/);
  });
});
