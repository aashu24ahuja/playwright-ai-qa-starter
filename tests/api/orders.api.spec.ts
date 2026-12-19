import { test, expect } from '@fixtures';
import { anOrder, aShipping, coupons, products } from '@data/builders';
import { users } from '@data/users';
import { ShopApiClient } from '@api/ShopApiClient';

test.describe('Orders API', () => {
  test('rejects orders from signed-out users', { tag: '@P0' }, async ({ api }) => {
    const res = await api.placeOrder(anOrder());

    expect(res.status()).toBe(401);
  });

  test.describe('when signed in', () => {
    test.beforeEach(async ({ api }) => {
      await api.loginOrThrow(users.standard);
    });

    test('creates an order and prices it correctly', { tag: ['@smoke', '@P0'] }, async ({ api }) => {
      const res = await api.placeOrder(
        anOrder({
          items: [
            { productId: products.keyboard.id, qty: 2 },
            { productId: products.mouse.id, qty: 1 },
          ],
          coupon: coupons.tenPercent,
        }),
      );

      expect(res.status()).toBe(201);
      const order = await res.json();
      const subtotal = 2 * products.keyboard.price + products.mouse.price;
      const discount = Math.round(subtotal * 0.1);
      expect(order).toMatchObject({ status: 'CONFIRMED', subtotal, discount, total: subtotal - discount });

      const fetched = await api.getOrder(order.orderId);
      await expect(fetched).toBeOK();
    });

    // Negative cases as data: each row is a rule the API must enforce.
    const invalidOrders = [
      { why: 'an empty cart', order: anOrder({ items: [] }), status: 400, error: /at least one item/ },
      { why: 'an unknown product', order: anOrder({ items: [{ productId: 'p-999', qty: 1 }] }), status: 400, error: /Unknown product/ },
      { why: 'a zero quantity', order: anOrder({ items: [{ productId: products.keyboard.id, qty: 0 }] }), status: 400, error: /positive whole number/ },
      { why: 'more than the stock', order: anOrder({ items: [{ productId: products.headphones.id, qty: products.headphones.stock + 1 }] }), status: 409, error: /Only 5 left/ },
      { why: 'a 5-digit PIN code', order: anOrder({ shipping: aShipping({ pincode: '41021' }) }), status: 400, error: /6-digit PIN code/ },
    ];
    for (const { why, order, status, error } of invalidOrders) {
      test(`rejects ${why}`, { tag: '@P1' }, async ({ api }) => {
        const res = await api.placeOrder(order);

        expect(res.status()).toBe(status);
        expect((await res.json()).error).toMatch(error);
      });
    }

    test("cannot read another user's order", { tag: ['@P0', '@security'] }, async ({ api, playwright, baseURL }) => {
      const created = await (await api.placeOrder(anOrder())).json();

      // A second, independent session for a different user: no tokens shared with the first.
      const otherContext = await playwright.request.newContext({ baseURL });
      const otherUser = new ShopApiClient(otherContext);
      await otherUser.loginOrThrow(users.second);

      const res = await otherUser.getOrder(created.orderId);

      // 404, not 403: the API must not even confirm that the order exists.
      expect(res.status()).toBe(404);
      await otherContext.dispose();
    });
  });
});
