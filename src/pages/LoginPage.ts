import { expect, type Locator, type Page } from '@playwright/test';
import type { User } from '@data/users';
import { BasePage } from './BasePage';

export class LoginPage extends BasePage {
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    super(page);
    // Role and label locators read like the UI and survive markup refactors.
    this.email = page.getByLabel('Email');
    this.password = page.getByLabel('Password');
    this.submit = page.getByRole('button', { name: 'Sign in' });
    this.error = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto('/#/login');
    await expect(this.heading('Sign in')).toBeVisible();
  }

  async login(user: Pick<User, 'email' | 'password'>) {
    await this.email.fill(user.email);
    await this.password.fill(user.password);
    await this.submit.click();
  }
}
