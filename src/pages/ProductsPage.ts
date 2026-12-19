import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

export class ProductsPage extends BasePage {
  readonly list: Locator;

  constructor(page: Page) {
    super(page);
    this.list = page.getByRole('list', { name: 'Products' });
  }

  async goto() {
    await this.page.goto('/#/products');
    await expect(this.heading('Products')).toBeVisible();
  }

  card(productName: string) {
    return this.list.getByRole('listitem', { name: productName });
  }

  addToCartButton(productName: string) {
    return this.card(productName).getByRole('button', { name: 'Add to cart' });
  }

  async addToCart(productName: string, times = 1) {
    for (let i = 0; i < times; i++) await this.addToCartButton(productName).click();
  }
}
