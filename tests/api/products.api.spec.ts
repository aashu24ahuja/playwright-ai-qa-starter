import { test, expect } from '@fixtures';
import { products } from '@data/builders';

test.describe('Products API', () => {
  test('lists the catalogue with a valid shape', { tag: ['@smoke', '@P0'] }, async ({ api }) => {
    const res = await api.products();

    await expect(res).toBeOK();
    const body = await res.json();
    expect(body.length).toBeGreaterThan(0);
    // Contract check: every product has the fields the UI depends on, with the right types.
    for (const product of body) {
      expect(product).toEqual({
        id: expect.stringMatching(/^p-\d+$/),
        name: expect.any(String),
        price: expect.any(Number),
        stock: expect.any(Number),
      });
      expect(product.price).toBeGreaterThan(0);
    }
  });

  test('returns a single product by id', { tag: '@P1' }, async ({ api }) => {
    const res = await api.product(products.keyboard.id);

    await expect(res).toBeOK();
    expect(await res.json()).toMatchObject({ id: products.keyboard.id, name: products.keyboard.name });
  });

  test('returns 404 for an unknown product', { tag: '@P1' }, async ({ api }) => {
    const res = await api.product('p-999');

    expect(res.status()).toBe(404);
    expect(await res.json()).toEqual({ error: 'Product not found' });
  });
});
