import { expect, test } from '../../src/fixtures/base.fixture.js';

test.describe('Catalog Sorting & Cart Financial Integrity @e2e', () => {
  test('sorts catalog prices numerically low-to-high and high-to-low @regression', async ({
    authenticatedPage,
    inventoryPage,
  }) => {
    await expect(authenticatedPage).toHaveURL(/inventory\.html/);

    await inventoryPage.sortBy('lohi');
    const ascending = await inventoryPage.getVisibleItemPrices();
    expect(ascending.length).toBeGreaterThan(1);
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b));

    await inventoryPage.sortBy('hilo');
    const descending = await inventoryPage.getVisibleItemPrices();
    expect(descending).toEqual([...descending].sort((a, b) => b - a));
  });

  test('sorts catalog product names alphabetically Z-to-A @regression', async ({
    authenticatedPage,
    inventoryPage,
  }) => {
    await expect(authenticatedPage).toHaveURL(/inventory\.html/);

    await inventoryPage.sortBy('za');
    const namesDesc = await inventoryPage.getVisibleItemNames();
    expect(namesDesc.length).toBeGreaterThan(1);
    expect(namesDesc).toEqual([...namesDesc].sort((a, b) => b.localeCompare(a)));
  });

  test('handles cart mutations and validates exact multi-item subtotal + tax math @smoke', async ({
    authenticatedPage,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    // Add two products ($29.99 + $9.99)
    await inventoryPage.addItemToCart('sauce-labs-backpack');
    await inventoryPage.addItemToCart('sauce-labs-bike-light');
    await inventoryPage.expectCartCount(2);

    // Mutate cart: remove Bike Light, continue shopping, add Bolt T-Shirt ($15.99)
    await inventoryPage.openCart();
    await cartPage.expectLoaded();
    await cartPage.removeItem('sauce-labs-bike-light');
    await cartPage.expectItemRemoved('Sauce Labs Bike Light');
    await cartPage.expectItemCount(1);

    await cartPage.continueShopping();
    await inventoryPage.addItemToCart('sauce-labs-bolt-t-shirt');
    await inventoryPage.expectCartCount(2);

    // Proceed through checkout and assert exact financial math ($29.99 + $15.99 = $45.98)
    await inventoryPage.openCart();
    await cartPage.expectItemCount(2);
    await cartPage.expectItemVisible('Sauce Labs Backpack');
    await cartPage.expectItemVisible('Sauce Labs Bolt T-Shirt');
    await cartPage.proceedToCheckout();

    await checkoutPage.fillShippingDetails({
      firstName: 'Margaret',
      lastName: 'Hamilton',
      postalCode: '02139',
    });
    await checkoutPage.continueToOverview();
    await checkoutPage.expectOverviewVisible('Sauce Labs Backpack');

    const totals = await checkoutPage.getOrderTotals();
    expect(totals.subtotal).toBe(45.98);
    expect(totals.tax).toBeGreaterThan(0);
    expect(totals.total).toBe(Number((totals.subtotal + totals.tax).toFixed(2)));

    await checkoutPage.finishOrder();
    await checkoutPage.expectOrderCompleted();
    await inventoryPage.expectCartEmpty();
    await expect(authenticatedPage).toHaveURL(/checkout-complete\.html/);
  });
});
