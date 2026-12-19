import { expect, type Locator, type Page } from '@playwright/test';
import type { Shipping } from '@data/builders';
import { BasePage } from './BasePage';

export class CheckoutPage extends BasePage {
  readonly fullName: Locator;
  readonly address: Locator;
  readonly pincode: Locator;
  readonly placeOrder: Locator;
  readonly error: Locator;
  readonly orderId: Locator;
  readonly orderTotal: Locator;

  constructor(page: Page) {
    super(page);
    this.fullName = page.getByLabel('Full name');
    this.address = page.getByLabel('Address');
    this.pincode = page.getByLabel('PIN code');
    this.placeOrder = page.getByRole('button', { name: 'Place order' });
    this.error = page.getByRole('alert');
    this.orderId = page.getByTestId('order-id');
    this.orderTotal = page.getByTestId('order-total');
  }

  async fill(shipping: Shipping) {
    await this.fullName.fill(shipping.name);
    await this.address.fill(shipping.address);
    await this.pincode.fill(shipping.pincode);
  }

  async submit(shipping: Shipping) {
    await this.fill(shipping);
    await this.placeOrder.click();
  }

  async expectConfirmed() {
    await expect(this.heading('Order confirmed')).toBeVisible();
    await expect(this.orderId).toHaveText(/^ORD-[A-Z0-9]+$/);
  }
}
