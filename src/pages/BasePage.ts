import type { Locator, Page } from '@playwright/test';

/** Shared chrome every screen has: the header, cart badge and toast messages. */
export abstract class BasePage {
  readonly cartCount: Locator;
  readonly toast: Locator;
  readonly signOut: Locator;

  constructor(protected readonly page: Page) {
    this.cartCount = page.getByTestId('cart-count');
    this.toast = page.locator('#toast');
    this.signOut = page.getByRole('button', { name: 'Sign out' });
  }

  heading(name: string | RegExp) {
    return this.page.getByRole('heading', { level: 1, name });
  }
}
