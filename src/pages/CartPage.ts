import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class CartPage extends BasePage {
  readonly rows: Locator;
  readonly couponInput: Locator;
  readonly applyCoupon: Locator;
  readonly couponMessage: Locator;
  readonly subtotal: Locator;
  readonly discount: Locator;
  readonly total: Locator;
  readonly checkout: Locator;
  readonly emptyMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.rows = page.getByTestId('cart-row');
    this.couponInput = page.getByLabel('Coupon code');
    this.applyCoupon = page.getByRole('button', { name: 'Apply' });
    this.couponMessage = page.locator('#coupon-msg');
    this.subtotal = page.getByTestId('subtotal');
    this.discount = page.getByTestId('discount');
    this.total = page.getByTestId('total');
    this.checkout = page.getByRole('link', { name: 'Proceed to checkout' });
    this.emptyMessage = page.getByText('Your cart is empty.');
  }

  async goto() {
    await this.page.goto('/#/cart');
    await expect(this.heading('Your cart')).toBeVisible();
  }

  row(productName: string) {
    return this.rows.filter({ hasText: productName });
  }

  async setQuantity(productName: string, qty: number) {
    const input = this.page.getByLabel(`Quantity for ${productName}`);
    await input.fill(String(qty));
    await input.press('Enter');
    await input.blur();
  }

  async remove(productName: string) {
    await this.page.getByRole('button', { name: `Remove ${productName}` }).click();
  }

  async apply(code: string) {
    await this.couponInput.fill(code);
    await this.applyCoupon.click();
  }
}
