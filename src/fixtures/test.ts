import { test as base, expect } from '@playwright/test';
import { ShopApiClient } from '@api/ShopApiClient';
import { users } from '@data/users';
import { CartPage } from '@pages/CartPage';
import { CheckoutPage } from '@pages/CheckoutPage';
import { LoginPage } from '@pages/LoginPage';
import { ProductsPage } from '@pages/ProductsPage';

type Fixtures = {
  api: ShopApiClient;
  loginPage: LoginPage;
  productsPage: ProductsPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  /** A page that is already signed in, set up through the API in milliseconds (no UI login). */
  signedInPage: ProductsPage;
};

export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    await use(new ShopApiClient(request));
  },
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  productsPage: async ({ page }, use) => use(new ProductsPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),

  signedInPage: async ({ page, api, productsPage }, use) => {
    const token = await api.loginOrThrow(users.standard);
    // Seed the session before any app script runs, exactly as a real login would leave it.
    await page.addInitScript(
      ([t, name]) => {
        if (!sessionStorage.getItem('token')) {
          sessionStorage.setItem('token', t);
          sessionStorage.setItem('name', name);
        }
      },
      [token, users.standard.name] as const,
    );
    await productsPage.goto();
    await use(productsPage);
  },
});

export { expect };
