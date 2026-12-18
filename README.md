# senior-qa-harness

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E%20%2B%20API-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![MCP](https://img.shields.io/badge/MCP-Multi--Agent%20Orchestration-6D28D9)](https://modelcontextprotocol.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A production-grade reference architecture for **Harness-First QA Engineering**: **95% fast, deterministic Playwright CI/CD execution** paired with **5% event-driven multi-agent orchestration via MCP** (planning, test generation, root-cause triage, and controlled Human-in-the-Loop self-healing).

> **Core Principle:** Agents plan, explore, and diagnose. Deterministic code executes, asserts, and gates. No test is ever accepted because an LLM claims it passed — only real exit codes (`0`), strict assertions, ESLint, and automated quality evals are authoritative.

---

## Why Harness-First Over Agent-Only?

Pure "AI agent testing" (running an LLM in the browser on every PR) fails in production for four predictable reasons:
1. **Non-determinism:** LLMs can silently reinterpret failures or pass flaky screens.
2. **Latency & Cost:** Reasoning over DOM snapshots on every commit turns a 5-second CI suite into a 10-minute bill.
3. **Assertion Erosion:** Unconstrained self-healing agents often weaken or delete `expect()` calls to make CI green.
4. **No Institutional Memory:** Without persistent governance, agents repeat the same brittle selector mistakes.

**`senior-qa-harness` solves this** by keeping the CI hot path **100% deterministic (0 LLM calls)** and triggering specialized, contract-bound agents **only on specific lifecycle events** (new feature story or CI failure), gated by `AGENTS.md`, `PATTERNS.md`, ESLint, and `src/evals/test-quality.eval.ts`.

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
senior-qa-harness/
├── AGENTS.md                       # Master runbook, locator hierarchy & HITL guardrails
├── PROJECT-PROFILE.md              # SUT architecture, environments, roles & critical journeys
├── PATTERNS.md                     # Persistent QA memory of quirks, drift & known failures
├── mcp.json                        # MCP config: @playwright/mcp, GitHub MCP, logs-readonly MCP
├── .env.example                    # Parameterized BASE_URL & test user credentials
├── playwright.config.ts            # Parallelism, traces/video on failure, HTML + JUnit XML
├── eslint.config.mjs               # Strict eslint-plugin-playwright anti-antipattern rules
├── .agents/                        # Role contracts & boundaries for all 4 agents
├── specs/
│   └── checkout-e2e.plan.md        # Structured test plan (happy, negative & locked-user paths)
├── src/
│   ├── fixtures/base.fixture.ts    # Reusable auth fixture, Page Objects & storage teardown
│   ├── pages/                      # Typed Page Objects (LoginPage, InventoryPage, CheckoutPage)
│   ├── api/health.client.ts        # Pre-flight API availability & latency check
│   └── evals/test-quality.eval.ts  # Deterministic static auditor for AI-generated tests
├── tests/
│   ├── seed.spec.ts                # Authenticated baseline seed for MCP agent exploration
│   └── e2e/checkout.spec.ts        # Deterministic E2E suite (happy + negative + locked user)
├── scripts/
│   └── mock-logs-mcp.ts            # Zero-dependency JSON-RPC 2.0 Read-Only MCP server
└── .github/workflows/
    ├── ci-deterministic.yml        # PR quality gate (0 LLM calls, uploads traces & JUnit)
    └── agent-triage-heal.yml       # Triggered only on CI failure via workflow_run
```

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
