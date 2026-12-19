import { test, expect } from '@fixtures';

// Network control lets you test states that are hard or slow to reproduce for real.
test.describe('Resilience with mocked network', () => {
  test('shows a retry option when the catalogue fails to load', { tag: '@P1' }, async ({ signedInPage, page }) => {
    let calls = 0;
    await page.route('**/api/products', async (route) => {
      calls++;
      if (calls === 1) return route.fulfill({ status: 500, json: { error: 'Database timeout' } });
      return route.continue();
    });

    await page.reload();
    await expect(page.getByRole('alert')).toContainText('Could not load products: Database timeout');

    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(signedInPage.list.getByRole('listitem')).toHaveCount(6);
  });

  test('renders a catalogue returned by the API without hard-coding it', { tag: '@P2' }, async ({ signedInPage, page }) => {
    await page.route('**/api/products', (route) =>
      route.fulfill({ json: [{ id: 'p-900', name: 'Mocked Gadget', price: 100, stock: 1 }] }),
    );

    await page.reload();

    await expect(signedInPage.list.getByRole('listitem')).toHaveCount(1);
    await expect(signedInPage.card('Mocked Gadget')).toContainText('₹100');
  });
});
