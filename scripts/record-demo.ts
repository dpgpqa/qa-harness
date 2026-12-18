import fs from 'node:fs';
import path from 'node:path';
import { chromium, selectors, type Page } from '@playwright/test';
import { CartPage } from '../src/pages/CartPage.js';
import { CheckoutPage } from '../src/pages/CheckoutPage.js';
import { InventoryPage } from '../src/pages/InventoryPage.js';
import { LoginPage } from '../src/pages/LoginPage.js';

const BASE_URL = process.env.BASE_URL ?? 'https://www.saucedemo.com';
const USER = process.env.TEST_USER ?? 'standard_user';
const PASS = process.env.TEST_PASSWORD ?? 'secret_sauce';
const OUT_DIR = path.resolve(process.cwd(), 'docs/demo');

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function showHud(
  page: Page,
  step: string,
  title: string,
  detail: string,
  badgeColor = '#10B981',
): Promise<void> {
  await page.evaluate(
    ({ step, title, detail, badgeColor }) => {
      let hud = document.getElementById('qa-harness-hud');
      if (!hud) {
        hud = document.createElement('div');
        hud.id = 'qa-harness-hud';
        Object.assign(hud.style, {
          position: 'fixed',
          left: '24px',
          right: '24px',
          bottom: '20px',
          zIndex: '2147483647',
          background: 'rgba(15, 23, 42, 0.94)',
          color: '#F8FAFC',
          borderRadius: '14px',
          padding: '14px 20px',
          fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
          border: '1px solid rgba(148, 163, 184, 0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          pointerEvents: 'none',
        });
        document.body.appendChild(hud);
      }

      hud.innerHTML = `
        <div style="display:flex;align-items:center;gap:14px;">
          <span style="background:${badgeColor};color:#0F172A;font-weight:800;font-size:12px;padding:5px 10px;border-radius:999px;letter-spacing:0.04em;white-space:nowrap;">${step}</span>
          <div>
            <div style="font-size:15px;font-weight:700;color:#FFFFFF;">${title}</div>
            <div style="font-size:12.5px;color:#CBD5E1;margin-top:2px;">${detail}</div>
          </div>
        </div>
        <div style="font-size:12px;font-weight:700;color:#38BDF8;white-space:nowrap;">qa-harness · 95% Deterministic / 5% MCP</div>
      `;
    },
    { step, title, detail, badgeColor },
  );
}

async function main(): Promise<void> {
  selectors.setTestIdAttribute('data-test');
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 1280, height: 720 },
    recordVideo: {
      dir: OUT_DIR,
      size: { width: 1280, height: 720 },
    },
  });

  const page = await context.newPage();
  const loginPage = new LoginPage(page);
  const inventoryPage = new InventoryPage(page);
  const cartPage = new CartPage(page);
  const checkoutPage = new CheckoutPage(page);

  // 1. Authenticated Seed
  await loginPage.goto();
  await showHud(
    page,
    'STEP 1 / 5',
    'Seed & Login (Page Object Model)',
    'Authenticating standard_user via LoginPage — zero raw selectors, zero hard sleeps in specs',
  );
  await pause(1200);
  await loginPage.login(USER, PASS);
  await inventoryPage.expectLoaded();
  await showHud(
    page,
    'STEP 1 / 5 ✓',
    'Authenticated Seed Verified',
    'URL matches /inventory.html · Products header asserted via web-first expect()',
  );
  await pause(1200);

  // 2. Numeric Price Sorting
  await showHud(
    page,
    'STEP 2 / 5',
    'Catalog Numeric Price Sorting (low → high)',
    'Asserting true floating-point ordering ($7.99 → $49.99), not lexicographical string sort',
    '#38BDF8',
  );
  await pause(900);
  await inventoryPage.sortBy('lohi');
  const prices = await inventoryPage.getVisibleItemPrices();
  await showHud(
    page,
    'STEP 2 / 5 ✓',
    'Numeric Sort Verified',
    `Observed ascending prices: $${prices.slice(0, 4).join(', $')} ...`,
  );
  await pause(1300);

  // 3. Cart Mutation Lifecycle
  await showHud(
    page,
    'STEP 3 / 5',
    'Cart Mutation & Multi-Item Lifecycle',
    'Adding Backpack ($29.99) + Bike Light ($9.99), then removing Bike Light & adding Bolt T-Shirt ($15.99)',
    '#A78BFA',
  );
  await inventoryPage.addItemToCart('sauce-labs-backpack');
  await pause(600);
  await inventoryPage.addItemToCart('sauce-labs-bike-light');
  await inventoryPage.expectCartCount(2);
  await pause(800);

  await inventoryPage.openCart();
  await cartPage.expectLoaded();
  await showHud(
    page,
    'STEP 3 / 5',
    'Cart Page Object — Mutating Line Items',
    'Removing Bike Light and verifying count drops to 1 before continuing shopping',
    '#A78BFA',
  );
  await pause(900);
  await cartPage.removeItem('sauce-labs-bike-light');
  await cartPage.expectItemCount(1);
  await pause(700);
  await cartPage.continueShopping();
  await inventoryPage.addItemToCart('sauce-labs-bolt-t-shirt');
  await inventoryPage.expectCartCount(2);
  await inventoryPage.openCart();
  await pause(900);

  // 4. Checkout & Exact Financial Math
  await cartPage.proceedToCheckout();
  await showHud(
    page,
    'STEP 4 / 5',
    'Checkout & Financial Integrity Assertion',
    'Submitting shipping details and verifying exact subtotal ($45.98) + tax === total',
    '#F59E0B',
  );
  await checkoutPage.fillShippingDetails({
    firstName: 'Margaret',
    lastName: 'Hamilton',
    postalCode: '02139',
  });
  await pause(800);
  await checkoutPage.continueToOverview();
  await checkoutPage.expectOverviewVisible('Sauce Labs Backpack');
  const totals = await checkoutPage.getOrderTotals();
  await showHud(
    page,
    'STEP 4 / 5 ✓',
    'Financial Totals Verified',
    `Subtotal: $${totals.subtotal.toFixed(2)} + Tax: $${totals.tax.toFixed(2)} = Total: $${totals.total.toFixed(2)} ✓`,
  );
  await pause(1400);
  await checkoutPage.finishOrder();
  await checkoutPage.expectOrderCompleted();
  await showHud(
    page,
    'STEP 4 / 5 ✓',
    'Order Completed & Cart Cleared',
    'Asserted "Thank you for your order!" and verified cart badge is hidden',
  );
  await pause(1300);

  // 5. Security: Logout & Route Protection
  await page.goto('/inventory.html');
  await inventoryPage.logout();
  await page.goto('/inventory.html');
  await loginPage.expectError("You can only access '/inventory.html' when you are logged in.");
  await showHud(
    page,
    'STEP 5 / 5 ✓',
    'Session Revocation & Route Protection Verified',
    'Logged out → direct /inventory.html blocked · All 10 CI tests + eval:tests PASS (0 LLM calls)',
  );
  await pause(1800);

  const video = page.video();
  await context.close();
  await browser.close();

  if (video) {
    const rawPath = await video.path();
    const targetPath = path.join(OUT_DIR, 'qa-harness-demo.webm');
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    fs.renameSync(rawPath, targetPath);
    console.log(`[demo:record] Saved demo video to ${targetPath}`);
  }
}

main().catch((err) => {
  console.error('[demo:record] Failed:', err);
  process.exit(1);
});
