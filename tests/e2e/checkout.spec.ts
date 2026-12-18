import { expect, test } from '../../src/fixtures/base.fixture.js';

const LOCKED_USER = process.env.LOCKED_USER ?? 'locked_out_user';
const DEFAULT_PASSWORD = process.env.TEST_PASSWORD ?? 'secret_sauce';

test.describe('Checkout E2E Suite @e2e', () => {
  test('completes a single-item checkout end-to-end @smoke', async ({
    authenticatedPage,
    inventoryPage,
    checkoutPage,
  }) => {
    // Arrange & Act: add item and open cart
    await inventoryPage.addItemToCart('sauce-labs-backpack');
    await inventoryPage.expectCartCount(1);
    await inventoryPage.openCart();

    // Act: proceed through checkout steps
    await checkoutPage.expectCartItemVisible('Sauce Labs Backpack');
    await checkoutPage.proceedToCheckout();
    await checkoutPage.fillShippingDetails({
      firstName: 'Ada',
      lastName: 'Lovelace',
      postalCode: '10115',
    });
    await checkoutPage.continueToOverview();
    await checkoutPage.expectOverviewVisible('Sauce Labs Backpack');
    await checkoutPage.finishOrder();

    // Assert: order completed and cart cleared
    await checkoutPage.expectOrderCompleted();
    await inventoryPage.expectCartEmpty();
    await expect(authenticatedPage).toHaveURL(/checkout-complete\.html/);
  });

  test('blocks checkout progression when postal code is missing @regression', async ({
    authenticatedPage,
    inventoryPage,
    checkoutPage,
  }) => {
    // Arrange
    await inventoryPage.addItemToCart('sauce-labs-bike-light');
    await inventoryPage.openCart();
    await checkoutPage.proceedToCheckout();

    // Act: omit required postal code
    await checkoutPage.fillShippingDetails({
      firstName: 'Grace',
      lastName: 'Hopper',
      postalCode: '',
    });
    await checkoutPage.continueToOverview();

    // Assert: validation blocks checkout and preserves cart state
    await checkoutPage.expectCheckoutError('Error: Postal Code is required');
    await inventoryPage.expectCartCount(1);
    await expect(authenticatedPage).toHaveURL(/checkout-step-one\.html/);
  });

  test('prevents locked-out user from accessing inventory @regression', async ({
    page,
    loginPage,
  }) => {
    await loginPage.goto();
    await loginPage.login(LOCKED_USER, DEFAULT_PASSWORD);
    await loginPage.expectError('Sorry, this user has been locked out.');
    await expect(page).not.toHaveURL(/inventory\.html/);
  });
});
