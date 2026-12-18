# PATTERNS.md — Persistent QA Memory (Quirks, Fragile Selectors & Known Failures)

> **Purpose:** This file is the harness's long-term institutional memory. Before generating new tests or healing broken locators, **Generator**, **Triage**, and **Healer** agents must read this file so the team never diagnoses or fixes the same failure pattern twice.

---

## 1. Verified Selector Conventions

| Area | Preferred Selector | Avoid | Reason |
| :--- | :--- | :--- | :--- |
| Login fields | `getByPlaceholder('Username')` / `getByTestId('username')` | `#user-name` CSS IDs alone | `data-test` attributes are explicitly maintained for testing in SauceDemo (`testIdAttribute: 'data-test'`). |
| Add-to-cart buttons | `getByTestId('add-to-cart-sauce-labs-backpack')` | `getByRole('button', { name: 'Add to cart' }).first()` | Multiple cards share the same `"Add to cart"` label; `.first()` silently breaks if catalog sort order changes. |
| Cart badge | `getByTestId('shopping-cart-badge')` | `.shopping_cart_badge` CSS class | Class names are presentation details; `data-test` is the semantic contract. |
| Checkout errors | `getByTestId('error')` | `h3` generic tag selector | Scoped `data-test="error"` avoids matching unrelated headings. |

---

## 2. Recorded Failure & Healing Log

### Pattern #001 — Ambiguous "Add to cart" button after catalog re-ordering
- **Date:** 2026-01-12
- **Classification:** `UI_SELECTOR_DRIFT`
- **Symptom:** Strict mode violation — `locator.click: Error: strict mode violation: getByRole('button', { name: 'Add to cart' }) resolved to 6 elements`.
- **Root Cause:** Test relied on generic button text instead of product-scoped container or `data-test` slug.
- **Resolution:** Encapsulated `addItemToCart(productSlug)` inside `src/pages/InventoryPage.ts` using `getByTestId(\`add-to-cart-\${productSlug}\`)`.
- **Prevention Rule:** Never use `.first()` / `.nth(0)` on repeated catalog items; scope by product slug or item card container.

### Pattern #002 — False-positive timeout on transient DNS / CDN stall
- **Date:** 2026-02-04
- **Classification:** `ENVIRONMENT_FLAKINESS`
- **Symptom:** `page.goto('/')` timed out after `15000ms` on first attempt in CI, passed on retry #1.
- **Root Cause:** Transient GitHub runner egress latency; `HealthClient.checkAvailability()` logged HTTP latency spike > 4000ms.
- **Resolution:** Do **NOT** invoke Healer. Keep `retries: 2` in CI and check `mock-logs-mcp` health telemetry before blaming selectors.

### Pattern #003 — Checkout validation copy casing
- **Date:** 2026-03-01
- **Classification:** `PRODUCT_BUG` (when validation failed to block empty postal code in a staging build)
- **Symptom:** Clicking `Continue` with empty `Postal Code` navigated to Step Two instead of showing `"Error: Postal Code is required"`.
- **Resolution:** Triage classified as `PRODUCT_BUG` (confirmed via trace & zero selector errors). Healer was **explicitly blocked** from altering the assertion; Jira defect filed with Playwright trace attached.

---

## 3. How Agents Must Update This File
- **Triage:** Append a new `Pattern #XXX` entry whenever a novel `ENVIRONMENT_FLAKINESS` or recurring `PRODUCT_BUG` signature is discovered.
- **Healer:** Append a concise `UI_SELECTOR_DRIFT` entry whenever a locator is healed in `src/pages/`, noting old selector, new selector, and prevention rule.
