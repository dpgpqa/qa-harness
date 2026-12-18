# PROJECT-PROFILE.md — System Under Test (SUT) & Environment Profile

## 1. System Under Test (SUT)

- **Demo Application:** Swag Labs (SauceDemo) — `https://www.saucedemo.com`
- **Parametrization:** Overridable via `BASE_URL` in `.env` so the entire harness can be pointed at any staging or preview e-commerce web application without code changes.
- **Architecture:** Single-Page Application (React) with client-side cart state (`localStorage`), predictable `data-test` attributes (`testIdAttribute: 'data-test'`), and role-based form controls.

---

## 2. Environments

| Environment | Base URL | Purpose | Execution Mode |
| :--- | :--- | :--- | :--- |
| `local` | `https://www.saucedemo.com` (or `http://localhost:3000`) | Developer & agent exploration | Headed / UI mode / Seed |
| `ci` | `process.env.BASE_URL` | Deterministic PR quality gate | Headless Chromium, 2 workers, 2 retries |
| `staging` | Configurable via GitHub Environment secret | Pre-release smoke & checkout validation | Scheduled / Release workflow |

---

## 3. Test Roles & Personas

| Role | Env Variable | Expected Behavior |
| :--- | :--- | :--- |
| Standard Shopper | `TEST_USER` (`standard_user`) | Full access to catalog, cart, and checkout completion |
| Locked Account | `LOCKED_USER` (`locked_out_user`) | Blocked at login with explicit locked-out error banner |
| Guest / Unauthenticated | N/A | Redirected to login when accessing `/inventory.html` directly |

> Never hardcode production credentials. Always load via `.env` or GitHub Actions Secrets.

---

## 4. Business-Critical User Journeys (P0 / P1)

1. **P0 — Authentication & Session Bootstrap (`tests/seed.spec.ts`):** User authenticates cleanly and lands on `/inventory.html` with catalog items rendered. Used as the deterministic entry point for Playwright MCP exploration.
2. **P0 — End-to-End Checkout Happy Path (`tests/e2e/checkout.spec.ts`):** Authenticate → add item(s) to cart → verify cart badge & item summary → fill shipping details → verify order total & tax summary → complete order → assert confirmation header.
3. **P1 — Checkout Form Validation Negative Path (`tests/e2e/checkout.spec.ts`):** Attempting to continue checkout without required shipping fields (e.g., Postal Code) blocks progression and surfaces an explicit error banner without losing cart state.
4. **P1 — Pre-flight Health Check (`src/api/health.client.ts`):** Fast HTTP check verifying SUT availability before or alongside UI flows so network/infra outages are classified as `ENVIRONMENT_FLAKINESS`, not product bugs.
