# qa-harness

[![CI Deterministic](https://github.com/dpgpqa/qa-harness/actions/workflows/ci-deterministic.yml/badge.svg)](https://github.com/dpgpqa/qa-harness/actions/workflows/ci-deterministic.yml)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Watch_HD_Video-10B981?logo=playwright&logoColor=white)](https://dpgpqa.github.io/qa-harness/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E%20%2B%20API-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![MCP](https://img.shields.io/badge/MCP-Multi--Agent%20Orchestration-6D28D9)](https://modelcontextprotocol.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A production-grade, **adaptable** reference architecture for **Harness-First QA Engineering**: **95% fast, deterministic Playwright CI/CD execution** paired with **5% event-driven multi-agent orchestration via MCP** (planning, test generation, root-cause triage, and controlled Human-in-the-Loop self-healing).

> **Applied to a Real Live Web Application:** This repository is not a theoretical template — it is actively running against a **real live e-commerce application** (`https://www.saucedemo.com`) with **10 deterministic E2E + security + financial-integrity tests**, strict static AI-quality evals, and CI/CD verification, while remaining **100% parameterized and adaptable** to any other web product (SaaS, fintech, marketplaces, or internal portals).

> **Core Principle:** Agents plan, explore, and diagnose. Deterministic code executes, asserts, and gates. No test is ever accepted because an LLM claims it passed — only real exit codes (`0`), strict assertions, ESLint, and automated quality evals are authoritative.

---

## Live Multi-Agent Demo Video (Start to Finish)

[![qa-harness Live Multi-Agent Demo — Click to Watch HD Video](docs/demo/qa-harness-demo-preview.png)](https://dpgpqa.github.io/qa-harness/)

> **▶ [Watch the 1280×720 HD End-to-End Multi-Agent Demo on GitHub Pages](https://dpgpqa.github.io/qa-harness/)** · Raw recording: [`docs/demo/qa-harness-demo.webm`](docs/demo/qa-harness-demo.webm) · Re-generate with real live outputs anytime via `npm run demo:record`.

This split-screen demo captures **real Playwright browser screenshots, real `eval:tests` output, and real JSON-RPC telemetry from `scripts/mock-logs-mcp.ts`** to walk through all **4 agents from start to finish**:
1. **Planner Agent (`.agents/planner.agent.md`):** Explores live SauceDemo from `tests/seed.spec.ts` via Playwright MCP and writes `specs/catalog-cart-security.plan.md` (zero `.spec.ts` written).
2. **Generator Agent (`.agents/generator.agent.md`):** Builds typed Page Objects & deterministic specs and proves `typecheck`, `lint`, `eval:tests` (`0 violations`), and `playwright test` (`Subtotal $45.98 + Tax $3.68 = Total $49.66`).
3. **CI Deterministic Failure (95% Hot Path):** Simulated frontend PR renames a cart selector → `ci-deterministic.yml` fails with 0 LLM calls, uploads `junit.xml` + `trace.zip`, and fires `workflow_run`.
4. **Triage Agent (`.agents/triage.agent.md`, Read-Only):** Queries `scripts/mock-logs-mcp.ts` (`get_service_health` → `HEALTHY`, `0% 5xx`), rules out `PRODUCT_BUG` and infra flake, and classifies `UI_SELECTOR_DRIFT`.
5. **Healer Agent (`.agents/healer.agent.md`, HITL PR):** Patches *only* `src/pages/InventoryPage.ts` (never touches assertions), records the lesson in `PATTERNS.md`, re-verifies `npm run check:all` (`exit code 0`), and opens a Human-in-the-Loop PR.

---

## Why Harness-First Over Agent-Only?

Pure "AI agent testing" (running an LLM in the browser on every PR) fails in production for four predictable reasons:
1. **Non-determinism:** LLMs can silently reinterpret failures or pass flaky screens.
2. **Latency & Cost:** Reasoning over DOM snapshots on every commit turns a 5-second CI suite into a 10-minute bill.
3. **Assertion Erosion:** Unconstrained self-healing agents often weaken or delete `expect()` calls to make CI green.
4. **No Institutional Memory:** Without persistent governance, agents repeat the same brittle selector mistakes.

**`qa-harness` solves this** by keeping the CI hot path **100% deterministic (0 LLM calls)** and triggering specialized, contract-bound agents **only on specific lifecycle events** (new feature story or CI failure), gated by `AGENTS.md`, `PATTERNS.md`, ESLint, and `src/evals/test-quality.eval.ts`.

---

## Architecture Overview

```mermaid
flowchart LR
    subgraph Dev["1. Authoring & Governance (Pre-CI)"]
        Story["User Story / PR Diff"] --> Planner["Planner Agent<br/>(.agents/planner.agent.md)"]
        Seed["tests/seed.spec.ts<br/>+ Playwright MCP"] --> Planner
        Planner --> Plan["specs/*.plan.md"]
        Plan --> Generator["Generator Agent<br/>(.agents/generator.agent.md)"]
        Gov["AGENTS.md + PATTERNS.md<br/>+ PROJECT-PROFILE.md"] -.-> Generator
        Generator --> Suite["Deterministic Layer<br/>src/pages/ + src/fixtures/ + tests/e2e/"]
    end

    subgraph CI["2. Deterministic Hot Path — 95% (0 LLM Calls)"]
        Suite --> Gate["ci-deterministic.yml<br/>typecheck → lint → eval:tests → playwright test"]
        Gate -->|Exit 0| Pass["Merge Ready + HTML/JUnit Report"]
        Gate -->|Exit != 0| Artifacts["Artifacts: junit.xml + trace.zip + screenshots"]
    end

    subgraph Event["3. Event-Driven Agentic Path — 5% (On CI Failure Only)"]
        Artifacts --> Triage["Triage Agent (Read-Only)<br/>(.agents/triage.agent.md)"]
        MCP["MCP Servers (mcp.json)<br/>Playwright · GitHub · Logs Read-Only"] -.-> Triage
        Triage -->|PRODUCT_BUG| Jira["Jira-Ready Bug Report<br/>(Healer Blocked)"]
        Triage -->|ENVIRONMENT_FLAKINESS| Rerun["Log in PATTERNS.md + Rerun CI"]
        Triage -->|UI_SELECTOR_DRIFT| Healer["Healer Agent<br/>(.agents/healer.agent.md)"]
        Healer --> Verify["Re-run npm run check:all<br/>(Must Exit 0)"]
        Verify --> PR["Human-in-the-Loop PR<br/>(Never Push to main)"]
    end
```

---

## Multi-Agent Contracts & Event-Driven Flow

Each agent operates under a strict contract in `.agents/` with explicit read/write boundaries:

| Agent | Contract | Trigger | Scope & Hard Boundary |
| :--- | :--- | :--- | :--- |
| **Planner** | [`.agents/planner.agent.md`](.agents/planner.agent.md) | New feature / story | Explores SUT via Playwright MCP from `tests/seed.spec.ts` and writes `specs/*.plan.md`. Never writes `.spec.ts` code. |
| **Generator** | [`.agents/generator.agent.md`](.agents/generator.agent.md) | Approved `specs/*.plan.md` | Reuses `src/pages/` & `src/fixtures/`, generates typed Playwright tests, and must pass `npm run check:all`. |
| **Triage** | [`.agents/triage.agent.md`](.agents/triage.agent.md) | `workflow_run` failure | **Strictly read-only.** Correlates `junit.xml`, traces, and `logs-readonly` MCP to classify failures into `PRODUCT_BUG`, `ENVIRONMENT_FLAKINESS`, or `UI_SELECTOR_DRIFT`. |
| **Healer** | [`.agents/healer.agent.md`](.agents/healer.agent.md) | Triage = `UI_SELECTOR_DRIFT` | Patches **only** the broken locator in `src/pages/`, logs the lesson in `PATTERNS.md`, proves `exit code 0`, and opens a PR for human approval. Never weakens assertions. |

---

## Project Layout

```text
qa-harness/
├── AGENTS.md                       # Master runbook, locator hierarchy & HITL guardrails
├── PROJECT-PROFILE.md              # SUT architecture, environments, roles & critical journeys
├── PATTERNS.md                     # Persistent QA memory of quirks, drift & known failures
├── mcp.json                        # MCP config: @playwright/mcp, GitHub MCP, logs-readonly MCP
├── .env.example                    # Parameterized BASE_URL & test user credentials
├── playwright.config.ts            # Parallelism, traces/video on failure, HTML + JUnit XML
├── eslint.config.mjs               # Strict eslint-plugin-playwright anti-antipattern rules
├── .agents/                        # Role contracts & boundaries for all 4 agents
├── specs/
│   ├── checkout-e2e.plan.md        # Structured checkout plan (happy, negative & locked-user)
│   └── catalog-cart-security.plan.md # Real-world sorting, cart math & access control plan
├── src/
│   ├── fixtures/base.fixture.ts    # Reusable auth fixture, Page Objects & storage teardown
│   ├── pages/                      # Typed Page Objects (Login, Inventory, Cart, Checkout)
│   ├── api/health.client.ts        # Pre-flight API availability & latency check
│   └── evals/test-quality.eval.ts  # Deterministic static auditor for AI-generated tests
├── tests/
│   ├── seed.spec.ts                # Authenticated baseline seed for MCP agent exploration
│   └── e2e/
│       ├── checkout.spec.ts        # Checkout happy path, postal validation & locked user
│       ├── catalog-and-cart.spec.ts # Numeric sorting, cart mutations & subtotal + tax math
│       └── auth-security.spec.ts   # Direct-route protection, invalid login & logout revocation
├── scripts/
│   └── mock-logs-mcp.ts            # Zero-dependency JSON-RPC 2.0 Read-Only MCP server
└── .github/workflows/
    ├── ci-deterministic.yml        # PR quality gate (0 LLM calls, uploads traces & JUnit)
    └── agent-triage-heal.yml       # Triggered only on CI failure via workflow_run
```

---

## Real-World Test Scenarios & Coverage Matrix

The harness is actively exercised against **10 real-world e-commerce test cases** (`4 spec files`, running in parallel in **~7s** with **0 LLM calls** in CI):

| ID | Suite / Tags | Real-World Scenario | Business Risk Covered | Key Assertions | Spec File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-01` | `@seed` | Pre-flight health check & authenticated seed | Infra availability & agent baseline | `HealthClient.assertHealthy()` HTTP 200 + `/inventory.html` loaded | `tests/seed.spec.ts` |
| `TC-02` | `@e2e @smoke` | Single-item checkout happy path | Core revenue funnel | Cart badge `1`, overview total visible, `'Thank you for your order!'`, cart cleared | `tests/e2e/checkout.spec.ts` |
| `TC-03` | `@e2e @regression` | Missing postal code blocks checkout | Form validation & state retention | Stays on Step One, `'Error: Postal Code is required'`, cart count preserved | `tests/e2e/checkout.spec.ts` |
| `TC-04` | `@e2e @regression` | Locked-out user blocked at login | Account lockout policy | `'Sorry, this user has been locked out.'`, no redirect to `/inventory.html` | `tests/e2e/checkout.spec.ts` |
| `TC-05` | `@e2e @regression` | Numeric price sorting (`lohi` & `hilo`) | Catalog pricing accuracy | Strictly ascending and descending float comparison (prevents string-sort bugs) | `tests/e2e/catalog-and-cart.spec.ts` |
| `TC-06` | `@e2e @regression` | Alphabetical product sorting (`za`) | Catalog discovery UX | `localeCompare` descending name order across all catalog items | `tests/e2e/catalog-and-cart.spec.ts` |
| `TC-07` | `@e2e @smoke` | Cart add/remove lifecycle + multi-item financial math | Cart mutation & billing accuracy | Remove item, continue shopping, re-add; exact `subtotal ($45.98) + tax === total` | `tests/e2e/catalog-and-cart.spec.ts` |
| `TC-08` | `@e2e @security` | Direct unauthenticated navigation to `/inventory.html` | Route access control | Redirected to `/` with explicit login-required error banner | `tests/e2e/auth-security.spec.ts` |
| `TC-09` | `@e2e @security` | Invalid password rejected | Auth boundary | Explicit `'Username and password do not match'` banner, no session created | `tests/e2e/auth-security.spec.ts` |
| `TC-10` | `@e2e @security` | Logout revokes session & blocks re-entry | Session invalidation | Logout via menu → direct `/inventory.html` blocked with access-denied error | `tests/e2e/auth-security.spec.ts` |

---

## Real-World End-to-End Walkthrough (How the Harness Runs in Practice)

Here is how a real feature — **Catalog Sorting, Cart Financial Math & Route Security** — moved through the harness from requirement to green CI:

1. **Plan (`Planner Agent` → `specs/catalog-cart-security.plan.md`):**
   - Started from `tests/seed.spec.ts` and mapped business risks (numeric price sorting, multi-item `subtotal + tax = total` math, and unauthenticated route access) into concrete, verifiable scenarios.
2. **Generate (`Generator Agent` → `src/pages/` + `tests/e2e/`):**
   - Extended `InventoryPage.ts` and `CheckoutPage.ts`, created `CartPage.ts`, registered `cartPage` in `src/fixtures/base.fixture.ts`, and generated `catalog-and-cart.spec.ts` and `auth-security.spec.ts` with zero raw locators in specs.
3. **Deterministic Quality Gate (`npm run check:all` — 0 LLM Calls):**
   - `npm run typecheck` → `0` TypeScript errors.
   - `npm run lint` → `0` `eslint-plugin-playwright` errors.
   - `npm run eval:tests` → `PASS — Audited 4 spec file(s) with 0 AI-antipattern violations.`
   - `npm test` → `10 passed (7.3s)` across 8 parallel Chromium workers, generating `playwright-report/` and `test-results/junit.xml`.
4. **Event-Driven Failure Path (Only When CI Fails):**
   - If a frontend PR renames `data-test="product-sort-container"`, `ci-deterministic.yml` uploads `junit.xml` + `trace.zip` and triggers `agent-triage-heal.yml`.
   - **Triage** queries `scripts/mock-logs-mcp.ts` (`get_service_health` = `HEALTHY`, `0%` 5xx), confirms the failure is `UI_SELECTOR_DRIFT` (not a `PRODUCT_BUG`), and hands off to **Healer**.
   - **Healer** updates **only** `InventoryPage.ts`, appends the lesson to `PATTERNS.md`, proves `npm run check:all` exits `0`, and opens a PR for human QA approval.

---

## Continuous Self-Improvement Loop (Implemented Now vs. Roadmap)

A core goal of `qa-harness` is **compounding reliability** — the harness gets stronger every time a failure occurs instead of repeating the same bugs:

| Capability | Current Status | How It Works |
| :--- | :--- | :--- |
| **Institutional Memory (`PATTERNS.md`)** | **Live now** | Every selector drift, flaky infra quirk, and product bug signature is recorded so Planner, Generator, Triage, and Healer never repeat past mistakes. |
| **Deterministic AI Quality Gate (`npm run eval:tests` + ESLint)** | **Live now** | Automatically blocks LLM antipatterns (`waitForTimeout`, `.only`, brittle XPaths, missing assertions, raw `@playwright/test` imports in E2E) on every PR. |
| **Event-Driven Triage & Healing Contracts + CI Workflow** | **Live now (Hook-ready)** | `.github/workflows/agent-triage-heal.yml` triggers only on `ci-deterministic.yml` failures, downloads traces/JUnit XML, and enforces the `.agents/triage.agent.md` → `.agents/healer.agent.md` boundary. |
| **Fully Autonomous LLM Execution & Auto-PR in CI** | **Next Phase (Plug-in Ready)** | Connect an MCP-capable agent CLI (e.g. Claude Code / Gemini / GitHub Copilot CLI) + repository secret in `agent-triage-heal.yml` so Triage & Healer open verified Human-in-the-Loop PRs automatically without manual invocation. |

---

## Adapting to Any Other Web Use Case

`qa-harness` is intentionally decoupled from the demo SUT so you can reuse the exact same harness across **e-commerce, SaaS dashboards, fintech/banking portals, or B2B admin apps**:

1. **Point at your SUT:** Copy `.env.example` to `.env` and set `BASE_URL`, `API_HEALTH_URL`, and staging test credentials (or configure GitHub Actions repository variables/secrets).
2. **Update `PROJECT-PROFILE.md`:** Document your environments, user roles, and P0/P1 business journeys.
3. **Model your screens:** Replace `src/pages/*.ts` with your app's typed Page Objects, add new plans under `specs/*.plan.md`, and update `tests/seed.spec.ts` so Playwright MCP starts authenticated on your app's home route.
4. **Connect real observability MCP:** Replace `scripts/mock-logs-mcp.ts` in `mcp.json` with your read-only Datadog, Sentry, Grafana Loki, or CloudWatch MCP server so Triage correlates real production/staging logs during CI failures.

---

## Quick Start

```bash
# 1. Install dependencies & Chromium
npm ci
npx playwright install chromium

# 2. (Optional) Override target SUT or credentials
cp .env.example .env

# 3. Run the deterministic AI test quality auditor
npm run eval:tests

# 4. Run full static + E2E verification (typecheck + lint + eval:tests + Playwright)
npm run check:all

# 5. Run Playwright suite directly or inspect the HTML report
npm test
npm run report
```

### Verify the Read-Only Logs MCP Server Locally

```bash
printf '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n' | npm run mcp:logs
```

---

## Deterministic Quality Gates

Every PR — whether authored by a human or an AI agent — must pass four objective gates:

1. **Type Safety (`npm run typecheck`):** Strict TypeScript (`strict: true`, `noUnusedLocals`, `noImplicitReturns`).
2. **Playwright Linter (`npm run lint`):** `eslint-plugin-playwright` blocks `waitForTimeout`, `waitForSelector`, `{ force: true }`, `.only`, conditionals in tests, and missing web-first assertions.
3. **AI Test Quality Eval (`npm run eval:tests`):** Custom static auditor (`src/evals/test-quality.eval.ts`) that fails CI if any spec contains hard sleeps, `.only`, brittle XPaths, missing assertions, or raw `@playwright/test` imports inside `tests/e2e/`.
4. **Real Browser Execution (`npm test`):** Parallel Chromium execution producing `playwright-report/` and `test-results/junit.xml` with `trace: 'retain-on-failure'`.

---

## Design Decisions & Trade-offs

| Decision | Rationale | Trade-off |
| :--- | :--- | :--- |
| **95% Deterministic Hot Path / 5% Event-Driven Agents** | Keeps PR feedback fast (~5s locally, predictable CI cost, zero LLM hallucinations on green builds). | Requires maintaining Page Objects and `AGENTS.md` discipline upfront. |
| **Read-Only Triage Separation** | Separating `triage.agent.md` (read-only) from `healer.agent.md` (write-scoped) prevents an agent from "healing" a real `PRODUCT_BUG` by weakening assertions. | Adds one explicit classification handoff step on CI failures. |
| **Static Quality Eval (`test-quality.eval.ts`) + ESLint** | Catches classic LLM test smells (empty tests, `waitForTimeout`, brittle XPaths) before a browser even launches. | Requires keeping allowed Page Object assertion helpers synchronized with eval rules. |
| **Persistent Memory in `PATTERNS.md`** | Prevents repeated diagnosis of known selector quirks or environment flakiness across agent sessions. | Requires lightweight curation during PR reviews so stale patterns are pruned. |
| **Human-in-the-Loop PRs Only** | Guarantees auditability, security, and architectural ownership on `main`. | Self-healing fixes require a human click to merge rather than auto-merging blindly. |

---

## License

MIT
