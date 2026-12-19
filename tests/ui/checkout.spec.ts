import { test, expect } from '@fixtures';
import { aShipping, coupons, products, rupees } from '@data/builders';

test.describe('Checkout', () => {
  test.beforeEach(async ({ signedInPage, cartPage }) => {
    await signedInPage.addToCart(products.keyboard.name);
    await cartPage.goto();
  });

  test('a signed-in user can place an order end to end', { tag: ['@smoke', '@P0'] }, async ({ cartPage, checkoutPage, api, page }) => {
    await cartPage.checkout.click();
    await checkoutPage.submit(aShipping({ name: 'Priya Sharma' }));

    await checkoutPage.expectConfirmed();
    await expect(page.getByText('Thank you, Priya Sharma!')).toBeVisible();
    await expect(checkoutPage.orderTotal).toHaveText(rupees(products.keyboard.price));
    await expect(checkoutPage.cartCount).toHaveText('0');

    // Don't trust the UI alone: confirm the order really exists in the backend.
    const orderId = (await checkoutPage.orderId.textContent())!;
    const token = await page.evaluate(() => sessionStorage.getItem('token'));
    const res = await api.withToken(token!).getOrder(orderId);
    await expect(res).toBeOK();
    expect(await res.json()).toMatchObject({ orderId, status: 'CONFIRMED', total: products.keyboard.price });
  });

  test('the coupon discount carries through to the paid total', { tag: '@P0' }, async ({ cartPage, checkoutPage }) => {
    await cartPage.apply(coupons.tenPercent);
    await cartPage.checkout.click();
    await checkoutPage.submit(aShipping());

    await checkoutPage.expectConfirmed();
    await expect(checkoutPage.orderTotal).toHaveText(rupees(products.keyboard.price - Math.round(products.keyboard.price * 0.1)));
  });

  test('an invalid PIN code is rejected with a helpful message', { tag: '@P1' }, async ({ cartPage, checkoutPage }) => {
    await cartPage.checkout.click();
    await checkoutPage.submit(aShipping({ pincode: '12AB' }));

    await expect(checkoutPage.error).toContainText('6-digit PIN code');
    await expect(checkoutPage.placeOrder).toBeEnabled();
  });

  test('a backend failure shows an error and keeps the cart', { tag: '@P1' }, async ({ page, cartPage, checkoutPage }) => {
    // Simulate an outage only for this request: no test environment needed to break.
    await page.route('**/api/orders', (route) =>
      route.fulfill({ status: 503, json: { error: 'Payments are temporarily unavailable' } }),
    );

    await cartPage.checkout.click();
    await checkoutPage.submit(aShipping());

    await expect(checkoutPage.error).toHaveText('Payments are temporarily unavailable');
    await expect(checkoutPage.cartCount).toHaveText('1');
  });
});
