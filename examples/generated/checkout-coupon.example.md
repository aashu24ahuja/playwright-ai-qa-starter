> **Illustrative output.** This shows the format `npm run ai:generate -- examples/user-stories/checkout-coupon.md` produces, after an engineer's review. Your own run will differ. Treat every AI draft as a first pass: an engineer owns the final test design.

## Test design: QS-214 Apply a coupon at checkout

| ID | Priority | Type | Scenario | Steps | Expected result |
| --- | --- | --- | --- | --- | --- |
| TC-01 | P0 | UI | Valid coupon is carried through to the paid total | Add keyboard → cart → apply QA10 → checkout → place order | Confirmation total = ₹4,999 − ₹500 = ₹4,499 |
| TC-02 | P0 | API | Server prices the coupon, not the browser | POST /api/orders with QA10 | `discount` and `total` computed server-side and correct |
| TC-03 | P0 | Security | Tampered discount in the request is ignored | POST /api/orders with an extra `discount: 4999` field | Order total ignores the client value |
| TC-04 | P1 | UI | Valid code shows confirmation and discount line | Apply SHIPIT20 | "SHIPIT20 applied: 20% off"; discount line updates |
| TC-05 | P1 | UI | Codes are not case-sensitive | Apply `qa10` | Treated as QA10 |
| TC-06 | P1 | UI | Invalid code is rejected | Apply `FREESTUFF` | "Coupon is not valid"; total unchanged |
| TC-07 | P1 | UI | Second coupon replaces the first | Apply QA10, then SHIPIT20 | Only 20% off is applied |
| TC-08 | P1 | API | Unknown coupon on order is not discounted | POST /api/orders with `coupon: "NOPE"` | Order created, discount 0 (or 400: see question 1) |
| TC-09 | P2 | UI | Rounding to the nearest rupee | Apply QA10 to ₹1,999 | Discount ₹200, total ₹1,799 |
| TC-10 | P2 | UI | Coupon survives a quantity change | Apply QA10, then set quantity to 3 | Discount recalculated on the new subtotal |
| TC-11 | P2 | UI | Whitespace around a code | Apply `  QA10 ` | Accepted, or a clear message (see question 2) |
| TC-12 | P2 | A11y | Coupon result is announced | Apply a code with a screen reader | Message is in a live region (`role=status`) |

```ts
import { test, expect } from '@fixtures';
import { aShipping, anOrder, coupons, products, rupees } from '@data/builders';
import { users } from '@data/users';

test.describe('QS-214 Apply a coupon at checkout', () => {
  test('TC-01 valid coupon is carried through to the paid total', { tag: ['@P0', '@smoke'] }, async ({ signedInPage, cartPage, checkoutPage }) => {
    await signedInPage.addToCart(products.keyboard.name);
    await cartPage.goto();
    await cartPage.apply(coupons.tenPercent);
    await cartPage.checkout.click();
    await checkoutPage.submit(aShipping());

    await checkoutPage.expectConfirmed();
    await expect(checkoutPage.orderTotal).toHaveText(rupees(4499));
  });

  test('TC-02 server prices the coupon', { tag: '@P0' }, async ({ api }) => {
    await api.loginOrThrow(users.standard);
    const res = await api.placeOrder(anOrder({ coupon: coupons.tenPercent }));
    expect(await res.json()).toMatchObject({ subtotal: 4999, discount: 500, total: 4499 });
  });

  test('TC-03 a tampered discount in the request is ignored', { tag: ['@P0', '@security'] }, async ({ api }) => {
    await api.loginOrThrow(users.standard);
    const res = await api.placeOrder({ ...anOrder(), discount: 4999 } as never);
    expect((await res.json()).total).toBe(4999);
  });

  test.fixme('TC-04 valid code shows confirmation and discount line', { tag: '@P1' }, async () => {});
  test.fixme('TC-05 codes are not case-sensitive', { tag: '@P1' }, async () => {});
  test.fixme('TC-06 invalid code is rejected', { tag: '@P1' }, async () => {});
  test.fixme('TC-07 second coupon replaces the first', { tag: '@P1' }, async () => {});
  test.fixme('TC-08 unknown coupon on order is not discounted', { tag: '@P1' }, async () => {});
  test.fixme('TC-09 rounding to the nearest rupee', { tag: '@P2' }, async () => {});
  test.fixme('TC-10 coupon survives a quantity change', { tag: '@P2' }, async () => {});
  test.fixme('TC-11 whitespace around a code', { tag: '@P2' }, async () => {});
  test.fixme('TC-12 coupon result is announced', { tag: '@P2' }, async () => {});
});
```

### Questions for the product owner

1. If an order arrives with an unknown coupon (say a stale tab), should the API reject it with 400 or place it without a discount? The story does not say.
2. Should leading and trailing spaces be trimmed from codes? Users often paste them.
3. Is there a minimum order value or an expiry date for coupons? Neither is in the acceptance criteria.
4. Can a coupon be removed once applied? There is no "Remove coupon" in the story.
