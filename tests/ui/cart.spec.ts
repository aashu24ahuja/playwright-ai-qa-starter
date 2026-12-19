import { test, expect } from '@fixtures';
import { coupons, products, rupees } from '@data/builders';

test.describe('Cart', () => {
  test('adding products updates the badge and the cart', { tag: ['@smoke', '@P0'] }, async ({ signedInPage, cartPage }) => {
    await signedInPage.addToCart(products.keyboard.name);
    await signedInPage.addToCart(products.mouse.name, 2);

    await expect(signedInPage.cartCount).toHaveText('3');

    await cartPage.goto();
    await expect(cartPage.rows).toHaveCount(2);
    await expect(cartPage.subtotal).toHaveText(rupees(products.keyboard.price + 2 * products.mouse.price));
  });

  test('out-of-stock products cannot be added', { tag: '@P1' }, async ({ signedInPage }) => {
    await expect(signedInPage.card(products.dockOutOfStock.name)).toContainText('Out of stock');
    await expect(signedInPage.addToCartButton(products.dockOutOfStock.name)).toBeDisabled();
  });

  test('changing quantity recalculates the total', { tag: '@P1' }, async ({ signedInPage, cartPage }) => {
    await signedInPage.addToCart(products.keyboard.name);
    await cartPage.goto();

    await cartPage.setQuantity(products.keyboard.name, 3);

    await expect(cartPage.total).toHaveText(rupees(3 * products.keyboard.price));
  });

  test('removing the last item empties the cart', { tag: '@P2' }, async ({ signedInPage, cartPage }) => {
    await signedInPage.addToCart(products.mouse.name);
    await cartPage.goto();

    await cartPage.remove(products.mouse.name);

    await expect(cartPage.emptyMessage).toBeVisible();
    await expect(cartPage.cartCount).toHaveText('0');
  });

  // One test, many cases: the data drives it, so adding a coupon rule is a one-line change.
  const couponCases = [
    { code: coupons.tenPercent, percent: 10 },
    { code: coupons.twentyPercent, percent: 20 },
    { code: 'qa10', percent: 10, note: 'codes are case-insensitive' },
  ];
  for (const { code, percent, note } of couponCases) {
    test(`coupon ${code} takes ${percent}% off${note ? ` (${note})` : ''}`, { tag: '@P1' }, async ({ signedInPage, cartPage }) => {
      await signedInPage.addToCart(products.headphones.name);
      await cartPage.goto();

      await cartPage.apply(code);

      const discount = Math.round((products.headphones.price * percent) / 100);
      await expect(cartPage.couponMessage).toContainText(`${percent}% off`);
      await expect(cartPage.discount).toHaveText(`-${rupees(discount)}`);
      await expect(cartPage.total).toHaveText(rupees(products.headphones.price - discount));
    });
  }

  test('an invalid coupon is rejected and the price is unchanged', { tag: '@P1' }, async ({ signedInPage, cartPage }) => {
    await signedInPage.addToCart(products.headphones.name);
    await cartPage.goto();

    await cartPage.apply('FREESTUFF');

    await expect(cartPage.couponMessage).toHaveText('Coupon is not valid');
    await expect(cartPage.total).toHaveText(rupees(products.headphones.price));
  });
});
