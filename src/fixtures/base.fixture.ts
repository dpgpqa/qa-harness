import { test as base, expect, type Page } from '@playwright/test';
import { HealthClient } from '../api/health.client.js';
import { CartPage } from '../pages/CartPage.js';
import { CheckoutPage } from '../pages/CheckoutPage.js';
import { InventoryPage } from '../pages/InventoryPage.js';
import { LoginPage } from '../pages/LoginPage.js';

export interface QaHarnessFixtures {
  loginPage: LoginPage;
  inventoryPage: InventoryPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  healthClient: HealthClient;
  authenticatedPage: Page;
}

const DEFAULT_USER = process.env.TEST_USER ?? 'standard_user';
const DEFAULT_PASSWORD = process.env.TEST_PASSWORD ?? 'secret_sauce';

export const test = base.extend<QaHarnessFixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  inventoryPage: async ({ page }, use) => {
    await use(new InventoryPage(page));
  },

  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },

  checkoutPage: async ({ page }, use) => {
    await use(new CheckoutPage(page));
  },

  healthClient: async ({ request }, use) => {
    await use(new HealthClient(request));
  },

  /**
   * Provides a clean, authenticated session on /inventory.html and clears
   * client-side storage during teardown so parallel/repeated runs never collide.
   */
  authenticatedPage: async ({ page, loginPage, inventoryPage }, use) => {
    await loginPage.goto();
    await loginPage.login(DEFAULT_USER, DEFAULT_PASSWORD);
    await inventoryPage.expectLoaded();

    await use(page);

    if (!page.isClosed()) {
      await page.evaluate(() => {
        window.localStorage.clear();
        window.sessionStorage.clear();
      });
    }
  },
});

export { expect };
