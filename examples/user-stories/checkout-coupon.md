# QS-214: Apply a coupon at checkout

**As a** signed-in shopper
**I want to** apply a coupon code in my cart
**So that** I pay less on eligible orders

## Acceptance criteria

1. The cart has a "Coupon code" field and an "Apply" button.
2. A valid code shows "<CODE> applied: <n>% off" and the discount line updates.
3. Codes are not case-sensitive.
4. An invalid code shows "Coupon is not valid" and the total does not change.
5. The discount is carried through to the order total charged at checkout.
6. Only one coupon can be applied at a time; applying a second replaces the first.

## Notes from refinement

- Current codes: QA10 (10% off) and SHIPIT20 (20% off).
- Discounts are rounded to the nearest rupee.
