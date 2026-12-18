# Test Plan: Catalog Sorting, Cart Lifecycle, Financial Totals & Auth Security (`specs/catalog-cart-security.plan.md`)

- **Author:** Planner Agent (`.agents/planner.agent.md`)
- **Target SUT:** Swag Labs (`${BASE_URL}`, default `https://www.saucedemo.com`)
- **Seed Baseline:** `tests/seed.spec.ts` (authenticated as `standard_user`)
- **Priority:** P0 / P1 (Revenue, Pricing Integrity & Access Control)

---

## 1. Real-World Business Risks Covered
1. **Pricing & Financial Calculation Integrity:** Adding/removing multiple items must keep cart badge counts consistent and produce exact `Item total + Tax = Total` math on Checkout Step Two.
2. **Catalog Discovery & Sorting:** Price sorting (`lohi`, `hilo`) must sort numerically (not lexicographically, e.g. `$7.99` before `$15.99`), and alphabetical sorting (`za`) must order products cleanly.
3. **Authentication & Route Protection:** Unauthenticated direct navigation to protected routes (`/inventory.html`, `/cart.html`) must redirect to `/` with an explicit access-denied error; logging out must revoke session access.

---

## 2. Scenarios

### Scenario 1 — Numeric Price Sorting Low-to-High & High-to-Low (`@e2e @regression`)
- **Steps:**
  1. Start authenticated on `/inventory.html`.
  2. Select `Price (low to high)` (`lohi`) in product sort dropdown.
  3. Read all rendered item prices and assert ascending numeric order (`prices[i] <= prices[i + 1]`).
  4. Select `Price (high to low)` (`hilo`) and assert descending numeric order.

### Scenario 2 — Cart Mutation Lifecycle & Multi-Item Financial Total Verification (`@e2e @smoke`)
- **Steps:**
  1. Add `sauce-labs-backpack` ($29.99) and `sauce-labs-bike-light` ($9.99) → assert cart badge `2`.
  2. Open Cart, remove `sauce-labs-bike-light`, continue shopping, add `sauce-labs-bolt-t-shirt` ($15.99) → assert cart badge `2`.
  3. Open Cart → assert exactly 2 items (`Sauce Labs Backpack` and `Sauce Labs Bolt T-Shirt`) and `Sauce Labs Bike Light` is hidden.
  4. Proceed to Checkout Step One, submit shipping info, and reach Step Two (Overview).
- **Expected Assertions:**
  - `Item total` equals `$45.98` (`29.99 + 15.99`).
  - `Tax` is greater than `$0`.
  - `Total` equals `Number((subtotal + tax).toFixed(2))`.
  - Finishing order reaches `/checkout-complete.html` with `Thank you for your order!`.

### Scenario 3 — Unauthenticated Direct Route Protection (`@e2e @security`)
- **Steps:**
  1. In a clean unauthenticated context, navigate directly to `/inventory.html`.
- **Expected Assertions:**
  - Redirected back to `/` (Login button visible).
  - Error banner displays `You can only access '/inventory.html' when you are logged in.`.

### Scenario 4 — Invalid Credentials Rejected (`@e2e @security`)
- **Steps:**
  1. Open `/` and submit `standard_user` with wrong password `invalid_pass`.
- **Expected Assertions:**
  - Error banner displays `Username and password do not match any user in this service`.

### Scenario 5 — Logout Revokes Session & Blocks Re-Entry (`@e2e @security`)
- **Steps:**
  1. Start authenticated on `/inventory.html`.
  2. Open navigation menu and click `Logout`.
  3. Assert redirect to `/` (Login button visible).
  4. Attempt direct navigation to `/inventory.html`.
- **Expected Assertions:**
  - Blocked with `You can only access '/inventory.html' when you are logged in.`.
