// Test data builders: sensible defaults, override only what a test cares about.
// This keeps each test readable ("a shipping address with a bad PIN") instead of a wall of fields.

export type Shipping = { name: string; address: string; pincode: string };
export type OrderItem = { productId: string; qty: number };
export type OrderRequest = { items: OrderItem[]; coupon?: string; shipping: Shipping };

let counter = 0;
const unique = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

export function aShipping(overrides: Partial<Shipping> = {}): Shipping {
  return {
    name: `QA Buyer ${unique()}`,
    address: '221B, Palm Beach Road, Navi Mumbai',
    pincode: '410210',
    ...overrides,
  };
}

export function anOrder(overrides: Partial<OrderRequest> = {}): OrderRequest {
  return {
    items: [{ productId: products.keyboard.id, qty: 1 }],
    shipping: aShipping(),
    ...overrides,
  };
}

// Known catalogue entries the tests rely on.
export const products = {
  keyboard: { id: 'p-101', name: 'Mechanical Keyboard', price: 4999 },
  headphones: { id: 'p-102', name: 'Noise-Cancelling Headphones', price: 8999, stock: 5 },
  dockOutOfStock: { id: 'p-103', name: 'USB-C Dock', price: 3499 },
  mouse: { id: 'p-105', name: 'Ergonomic Mouse', price: 1999 },
} as const;

export const coupons = { tenPercent: 'QA10', twentyPercent: 'SHIPIT20' } as const;

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
