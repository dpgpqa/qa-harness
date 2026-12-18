# AGENTS.md — Master QA Harness Runbook & Engineering Guardrails

> **Core Principle:** Agents plan, explore, and diagnose (5%). Deterministic code executes, asserts, and gates (95%). No test is ever accepted based on an agent's self-report — only real exit codes (`0`), strict assertions, ESLint, and `npm run eval:tests` are authoritative.

---

## 1. Non-Negotiable Engineering Guardrails

### Locator Priority (Strict Order)
1. `page.getByRole(...)` — accessible semantic roles & names (preferred).
2. `page.getByLabel(...)` / `page.getByPlaceholder(...)` — form controls.
3. `page.getByTestId(...)` — maps to `data-test` in `playwright.config.ts`.
4. `page.getByText(...)` — only for stable copy or headings.
5. **FORBIDDEN:** Absolute XPaths (`//div[1]/...`, `xpath=...`), brittle CSS chains (`div > div > span:nth-child(3)`), or `.locator('.css-1a2b3c')` hashed classes.

### Synchronization & Determinism
- **ZERO `page.waitForTimeout(...)`** — hard sleeps are blocked by both ESLint (`playwright/no-wait-for-timeout`) and `npm run eval:tests`.
- **ZERO `page.waitForSelector(...)`** — use Playwright web-first auto-waiting locators and `expect(locator).toBeVisible()`.
- **ZERO `{ force: true }`** — forcing clicks hides real UI regressions (overlays, disabled buttons, layout shifts).
- **ZERO `.only` or `.skip`** committed to `main`.

### Assertions Integrity
- **NEVER delete, weaken, or comment out an `expect()`** to make a failing test pass.
- Every `test()` block must contain explicit, meaningful assertions (or delegate to a Page Object assertion method such as `expectOrderCompleted()`).
- If the application behavior changed intentionally, update the spec **only** after verifying the product requirement and documenting it in the PR description.

### Architecture Discipline (Page Objects & Fixtures)
- All tests in `tests/e2e/` **must** import `test` and `expect` from `src/fixtures/base.fixture.ts` (never raw `@playwright/test`).
- All selectors and screen interactions live in `src/pages/*.ts`. Test files express **business intent** (Arrange → Act → Assert), not raw DOM mechanics.
- Always check `PATTERNS.md` before writing or healing a selector to avoid repeating known mistakes.

---

## 2. Human-in-the-Loop (HITL) Workflow

- Agents **NEVER** push directly to `main`.
- Every agent-authored change (new test from Generator or selector fix from Healer) **must**:
  1. Run on a dedicated branch (`feat/test-...` or `fix/heal-...`).
  2. Pass all deterministic quality gates locally/CI:
     - `npm run typecheck`
     - `npm run lint`
     - `npm run eval:tests`
     - `npm test`
  3. Open a Pull Request with trace evidence, root-cause classification, and diff summary for human review.

---

## 3. Multi-Agent Responsibilities & Boundaries

| Agent | Trigger | Allowed Write Scope | Hard Boundary |
| :--- | :--- | :--- | :--- |
| **Planner** (`.agents/planner.agent.md`) | New user story / PR feature | `specs/*.plan.md` | Never writes `.spec.ts` code directly |
| **Generator** (`.agents/generator.agent.md`) | Approved `specs/*.plan.md` | `src/pages/`, `tests/e2e/` | Must pass `lint`, `eval:tests`, and `npm test` |
| **Triage** (`.agents/triage.agent.md`) | CI failure (`workflow_run`) | Read-only + Triage Report / Issue | Never edits source or test code |
| **Healer** (`.agents/healer.agent.md`) | Triage = `UI_SELECTOR_DRIFT` | `src/pages/`, `PATTERNS.md` | Never touches assertions or masks `PRODUCT_BUG` |

---

## 4. Definition of Done (Every PR)

```bash
npm run typecheck    # 0 TypeScript errors
npm run lint         # 0 ESLint / eslint-plugin-playwright errors
npm run eval:tests   # 0 AI-antipattern violations
npm test             # Exit code 0 with real browser execution
```
