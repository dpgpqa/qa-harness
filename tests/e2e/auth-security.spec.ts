import { expect, test } from '../../src/fixtures/base.fixture.js';

const DEFAULT_USER = process.env.TEST_USER ?? 'standard_user';

test.describe('Authentication & Route Access Control @e2e @security', () => {
  test('blocks unauthenticated direct navigation to /inventory.html', async ({
    page,
    loginPage,
  }) => {
    await page.goto('/inventory.html');
    await loginPage.expectError("You can only access '/inventory.html' when you are logged in.");
    await expect(page).not.toHaveURL(/inventory\.html/);
  });

  test('rejects invalid password with explicit authentication error', async ({
    page,
    loginPage,
  }) => {
    await loginPage.goto();
    await loginPage.login(DEFAULT_USER, 'wrong_password_123');
    await loginPage.expectError('Username and password do not match any user in this service');
    await expect(page).not.toHaveURL(/inventory\.html/);
  });

  test('revokes session on logout and prevents re-entry to protected routes', async ({
    authenticatedPage,
    inventoryPage,
    loginPage,
  }) => {
    await inventoryPage.logout();
    await expect(authenticatedPage).not.toHaveURL(/inventory\.html/);

    await authenticatedPage.goto('/inventory.html');
    await loginPage.expectError("You can only access '/inventory.html' when you are logged in.");
  });
});
