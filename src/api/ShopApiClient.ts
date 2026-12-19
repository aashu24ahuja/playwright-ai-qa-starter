import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { OrderRequest } from '@data/builders';
import type { User } from '@data/users';

/**
 * A thin, typed wrapper over the app's REST API.
 * UI tests use it to set up state fast (log in, create orders) instead of clicking through screens.
 */
export class ShopApiClient {
  private token?: string;

  constructor(private readonly request: APIRequestContext) {}

  private get authHeader(): Record<string, string> {
    return this.token ? { authorization: `Bearer ${this.token}` } : {};
  }

  async login(user: Pick<User, 'email' | 'password'>): Promise<APIResponse> {
    const res = await this.request.post('/api/login', { data: user });
    if (res.ok()) this.token = (await res.json()).token;
    return res;
  }

  async loginOrThrow(user: Pick<User, 'email' | 'password'>): Promise<string> {
    const res = await this.login(user);
    expect(res, `login failed for ${user.email}`).toBeOK();
    return this.token!;
  }

  /** Reuse a session created elsewhere, e.g. by a UI login in the same test. */
  withToken(token: string): this {
    this.token = token;
    return this;
  }

  products() {
    return this.request.get('/api/products');
  }

  product(id: string) {
    return this.request.get(`/api/products/${id}`);
  }

  placeOrder(order: OrderRequest) {
    return this.request.post('/api/orders', { data: order, headers: this.authHeader });
  }

  getOrder(orderId: string) {
    return this.request.get(`/api/orders/${orderId}`, { headers: this.authHeader });
  }
}
