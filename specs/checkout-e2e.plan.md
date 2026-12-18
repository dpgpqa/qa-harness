# Test Plan: E2E Checkout Flow (`specs/checkout-e2e.plan.md`)

- **Author:** Planner Agent (`.agents/planner.agent.md`)
- **Target SUT:** Swag Labs (`${BASE_URL}`, default `https://www.saucedemo.com`)
- **Seed Baseline:** `tests/seed.spec.ts` (authenticated as `standard_user` on `/inventory.html`)
- **Priority:** P0 (Revenue-Critical Path)

---

## 1. Preconditions
- SUT is reachable (`HealthClient.assertHealthy()` returns HTTP `200`).
- Clean browser context with empty cart state.
- Valid test user credentials provided via `TEST_USER` and `TEST_PASSWORD`.

---

## 2. Scenarios

### Scenario 1 — Complete Single-Item Checkout (Happy Path)
- **Tags:** `@e2e` `@smoke`
- **Steps:**
  1. Authenticate via `authenticatedPage` fixture (`LoginPage.login()`).
  2. Verify `InventoryPage` is loaded (`Products` header visible).
  3. Add `sauce-labs-backpack` to cart and verify cart badge displays `1`.
  4. Navigate to cart and verify `Sauce Labs Backpack` is listed.
  5. Proceed to Checkout Step One, fill First Name (`Ada`), Last Name (`Lovelace`), and Postal Code (`10115`), then continue.
  6. On Checkout Step Two (Overview), verify item title and order total are visible, then click `Finish`.
- **Expected Assertions:**
  - Confirmation URL matches `/checkout-complete\.html/`.
  - Completion header displays `Thank you for your order!`.
  - Cart badge is no longer visible (cart cleared).

### Scenario 2 — Missing Postal Code Blocks Checkout (Negative Path)
- **Tags:** `@e2e` `@regression`
- **Steps:**
  1. Authenticate via `authenticatedPage` fixture.
  2. Add `sauce-labs-bike-light` to cart and proceed to Checkout Step One.
  3. Fill First Name (`Grace`) and Last Name (`Hopper`), leaving Postal Code empty.
  4. Click `Continue`.
- **Expected Assertions:**
  - User remains on `/checkout-step-one\.html/`.
  - Error banner (`data-test="error"`) is visible and contains `Error: Postal Code is required`.
  - Cart badge still displays `1` (user state preserved).

### Scenario 3 — Locked-Out User Blocked at Login (Edge / Security Path)
- **Tags:** `@e2e` `@regression`
- **Steps:**
  1. Open `/` in a clean unauthenticated context.
  2. Attempt login with `LOCKED_USER` (`locked_out_user`) and `TEST_PASSWORD`.
- **Expected Assertions:**
  - Error banner (`data-test="error"`) displays `Sorry, this user has been locked out.`.
  - User is not redirected to `/inventory.html`.

---

## 3. Reusable Deterministic Assets
- **Fixtures:** `src/fixtures/base.fixture.ts` (`authenticatedPage`, `loginPage`, `inventoryPage`, `checkoutPage`, `healthClient`).
- **Page Objects:** `LoginPage.ts`, `InventoryPage.ts`, `CheckoutPage.ts`.
- **API Helper:** `src/api/health.client.ts`.
