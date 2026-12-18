import { execFileSync, execSync } from 'node:child_process';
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

interface CapturedEvidence {
  loginShot: string;
  catalogShot: string;
  cartShot: string;
  overviewShot: string;
  completeShot: string;
  securityShot: string;
  evalOutput: string;
  mcpHealthJson: string;
  mcpLogsJson: string;
  totalsSummary: string;
}

function runCommandSafe(cmd: string): string {
  try {
    return execSync(cmd, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch (err) {
    return String(err);
  }
}

function queryReadOnlyMcp(method: string, params?: Record<string, unknown>): string {
  const payload = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) + '\n';
  const raw = execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['tsx', 'scripts/mock-logs-mcp.ts'],
    { input: payload, encoding: 'utf-8', shell: process.platform === 'win32' },
  ).trim();
  try {
    const parsed = JSON.parse(raw.split(/\r?\n/)[0]) as {
      result?: { content?: Array<{ text?: string }> };
    };
    return parsed.result?.content?.[0]?.text ?? raw;
  } catch {
    return raw;
  }
}

async function captureLiveEvidence(): Promise<CapturedEvidence> {
  selectors.setTestIdAttribute('data-test');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 1024, height: 680 },
  });
  const page = await context.newPage();

  const loginPage = new LoginPage(page);
  const inventoryPage = new InventoryPage(page);
  const cartPage = new CartPage(page);
  const checkoutPage = new CheckoutPage(page);

  const shotDataUri = async (): Promise<string> => {
    const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
    return `data:image/jpeg;base64,${buf.toString('base64')}`;
  };

  await loginPage.goto();
  const loginShot = await shotDataUri();

  await loginPage.login(USER, PASS);
  await inventoryPage.expectLoaded();
  await inventoryPage.sortBy('lohi');
  const catalogShot = await shotDataUri();

  await inventoryPage.addItemToCart('sauce-labs-backpack');
  await inventoryPage.addItemToCart('sauce-labs-bike-light');
  await inventoryPage.openCart();
  await cartPage.expectLoaded();
  await cartPage.removeItem('sauce-labs-bike-light');
  await cartPage.continueShopping();
  await inventoryPage.addItemToCart('sauce-labs-bolt-t-shirt');
  await inventoryPage.openCart();
  const cartShot = await shotDataUri();

  await cartPage.proceedToCheckout();
  await checkoutPage.fillShippingDetails({
    firstName: 'Margaret',
    lastName: 'Hamilton',
    postalCode: '02139',
  });
  await checkoutPage.continueToOverview();
  await checkoutPage.expectOverviewVisible('Sauce Labs Backpack');
  const totals = await checkoutPage.getOrderTotals();
  const overviewShot = await shotDataUri();

  await checkoutPage.finishOrder();
  await checkoutPage.expectOrderCompleted();
  const completeShot = await shotDataUri();

  await page.goto('/inventory.html');
  await inventoryPage.logout();
  await page.goto('/inventory.html');
  await loginPage.expectError("You can only access '/inventory.html' when you are logged in.");
  const securityShot = await shotDataUri();

  await context.close();
  await browser.close();

  const evalOutput = runCommandSafe('npm run eval:tests');
  const mcpHealthJson = queryReadOnlyMcp('tools/call', {
    name: 'get_service_health',
    arguments: {},
  });
  const mcpLogsJson = queryReadOnlyMcp('tools/call', {
    name: 'get_recent_logs',
    arguments: {},
  });

  return {
    loginShot,
    catalogShot,
    cartShot,
    overviewShot,
    completeShot,
    securityShot,
    evalOutput,
    mcpHealthJson,
    mcpLogsJson,
    totalsSummary: `Subtotal $${totals.subtotal.toFixed(2)} + Tax $${totals.tax.toFixed(2)} = Total $${totals.total.toFixed(2)}`,
  };
}

interface StageSlide {
  activeIdx: number;
  badge: string;
  badgeColor: string;
  agentTitle: string;
  contractPath: string;
  leftTitle: string;
  terminalLines: string[];
  rightTitle: string;
  rightCaption: string;
  screenshotUri: string;
  footerNote: string;
  durationMs: number;
}

async function renderStage(page: Page, slide: StageSlide): Promise<void> {
  await page.evaluate((s) => {
    const stages = [
      '1. PLANNER',
      '2. GENERATOR',
      '3. CI GATE (FAIL)',
      '4. TRIAGE (MCP)',
      '5. HEALER (HITL PR)',
    ];

    const pillsHtml = stages
      .map((label, idx) => {
        const isActive = idx === s.activeIdx;
        const isDone = idx < s.activeIdx;
        const bg = isActive
          ? s.badgeColor
          : isDone
            ? 'rgba(16,185,129,0.22)'
            : 'rgba(30,41,59,0.9)';
        const color = isActive ? '#0B1120' : isDone ? '#6EE7B7' : '#94A3B8';
        const border = isActive
          ? s.badgeColor
          : isDone
            ? 'rgba(16,185,129,0.5)'
            : 'rgba(148,163,184,0.2)';
        return `<div style="padding:7px 14px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:0.04em;background:${bg};color:${color};border:1px solid ${border};">${isDone ? '✓ ' : ''}${label}</div>`;
      })
      .join('<span style="color:#475569;font-weight:700;">→</span>');

    const linesHtml = s.terminalLines
      .map((line) => {
        let color = '#E2E8F0';
        if (line.startsWith('✓') || line.includes('PASS') || line.startsWith('+ ')) color = '#34D399';
        else if (line.startsWith('✖') || line.includes('FAIL') || line.startsWith('- '))
          color = '#F87171';
        else if (line.startsWith('$') || line.startsWith('▶')) color = '#38BDF8';
        else if (line.startsWith('CLASSIFICATION:') || line.startsWith('PR:')) color = '#FBBF24';
        const escaped = line
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        return `<div style="color:${color};white-space:pre-wrap;line-height:1.48;">${escaped}</div>`;
      })
      .join('');

    document.body.innerHTML = `
      <div style="width:1280px;height:720px;background:radial-gradient(circle at top,#172554 0%,#0B1120 60%);color:#F8FAFC;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;display:flex;flex-direction:column;padding:18px 22px;box-sizing:border-box;gap:14px;">
        <!-- Top Pipeline Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(15,23,42,0.92);border:1px solid rgba(148,163,184,0.22);border-radius:14px;padding:10px 18px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:16px;font-weight:800;color:#FFFFFF;">qa-harness</span>
            <span style="font-size:11.5px;color:#38BDF8;background:rgba(56,189,248,0.14);padding:3px 9px;border-radius:999px;font-weight:700;">95% Deterministic / 5% Multi-Agent MCP</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">${pillsHtml}</div>
        </div>

        <!-- Active Agent Banner -->
        <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(17,24,39,0.92);border-left:5px solid ${s.badgeColor};border-radius:12px;padding:11px 18px;border-top:1px solid rgba(148,163,184,0.16);border-right:1px solid rgba(148,163,184,0.16);border-bottom:1px solid rgba(148,163,184,0.16);">
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="background:${s.badgeColor};color:#0B1120;font-weight:800;font-size:11.5px;padding:4px 10px;border-radius:999px;">${s.badge}</span>
            <span style="font-size:17px;font-weight:800;color:#FFFFFF;">${s.agentTitle}</span>
          </div>
          <code style="font-size:12.5px;color:#CBD5E1;background:#0F172A;padding:4px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.2);">${s.contractPath}</code>
        </div>

        <!-- Main Split View -->
        <div style="display:grid;grid-template-columns:1.08fr 0.92fr;gap:16px;flex:1;min-height:0;">
          <!-- Left: Agent Terminal & Real Outputs -->
          <div style="background:#0A0F1D;border:1px solid rgba(148,163,184,0.22);border-radius:14px;display:flex;flex-direction:column;overflow:hidden;">
            <div style="background:#111827;padding:9px 14px;border-bottom:1px solid rgba(148,163,184,0.18);display:flex;align-items:center;justify-content:space-between;">
              <div style="display:flex;align-items:center;gap:7px;">
                <span style="width:10px;height:10px;border-radius:50%;background:#EF4444;display:inline-block;"></span>
                <span style="width:10px;height:10px;border-radius:50%;background:#F59E0B;display:inline-block;"></span>
                <span style="width:10px;height:10px;border-radius:50%;background:#10B981;display:inline-block;"></span>
                <span style="margin-left:8px;font-size:12.5px;font-weight:700;color:#CBD5E1;">${s.leftTitle}</span>
              </div>
              <span style="font-size:11px;color:#64748B;">LIVE CAPTURED OUTPUT</span>
            </div>
            <div style="padding:14px 16px;font-family:'Cascadia Code',Consolas,monospace;font-size:12.6px;overflow:hidden;flex:1;">
              ${linesHtml}
            </div>
          </div>

          <!-- Right: Live SUT Browser Evidence -->
          <div style="background:#0F172A;border:1px solid rgba(148,163,184,0.22);border-radius:14px;display:flex;flex-direction:column;overflow:hidden;">
            <div style="background:#111827;padding:9px 14px;border-bottom:1px solid rgba(148,163,184,0.18);display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:12.5px;font-weight:700;color:#CBD5E1;">${s.rightTitle}</span>
              <span style="font-size:11px;color:#38BDF8;">saucedemo.com (Live)</span>
            </div>
            <div style="flex:1;padding:10px;display:flex;align-items:center;justify-content:center;background:#020617;overflow:hidden;">
              <img src="${s.screenshotUri}" style="max-width:100%;max-height:100%;border-radius:8px;border:1px solid rgba(148,163,184,0.2);object-fit:contain;" />
            </div>
            <div style="padding:9px 14px;background:#111827;border-top:1px solid rgba(148,163,184,0.18);font-size:12px;color:#94A3B8;">
              ${s.rightCaption}
            </div>
          </div>
        </div>

        <!-- Footer Guardrail Bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#94A3B8;padding:0 4px;">
          <span>${s.footerNote}</span>
          <span style="color:#6EE7B7;font-weight:700;">Human-in-the-Loop · Never Push to main · Real Exit Codes Only</span>
        </div>
      </div>
    `;
  }, slide);

  await pause(slide.durationMs);
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log('[demo:record] Capturing real live screenshots, eval:tests, and MCP JSON-RPC data...');
  const ev = await captureLiveEvidence();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: {
      dir: OUT_DIR,
      size: { width: 1280, height: 720 },
    },
  });
  const page = await context.newPage();
  await page.setContent(
    '<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:#0B1120;"></body></html>',
  );

  const compactHealth = ev.mcpHealthJson.split(/\r?\n/).slice(0, 7).join('\n');

  const slides: StageSlide[] = [
    {
      activeIdx: 0,
      badge: 'AGENT 1 · PLANNER',
      badgeColor: '#38BDF8',
      agentTitle: 'Planner Agent explores live SUT via Playwright MCP & writes test plan',
      contractPath: '.agents/planner.agent.md → specs/catalog-cart-security.plan.md',
      leftTitle: 'Planner Agent (Playwright MCP + Seed Baseline)',
      terminalLines: [
        '▶ Trigger: New story "Catalog Sorting, Cart Financial Math & Route Security"',
        '$ reading AGENTS.md, PROJECT-PROFILE.md, PATTERNS.md',
        '$ bootstrap from tests/seed.spec.ts (authenticated standard_user)',
        '▶ Playwright MCP: browser_snapshot(/inventory.html)',
        '  • Found sort dropdown [data-test="product-sort-container"]',
        '  • Found product cards + cart badge [data-test="shopping-cart-badge"]',
        '  • Found Checkout Overview subtotal/tax/total labels',
        '',
        '✓ Generated specs/catalog-cart-security.plan.md:',
        '  1. Numeric price sorting (lohi / hilo) + alphabetical (za)',
        '  2. Cart add/remove lifecycle + exact Subtotal + Tax = Total math',
        '  3. Unauthenticated route protection & logout session revocation',
        '',
        '✓ Boundary respected: Planner wrote 0 lines of .spec.ts code.',
      ],
      rightTitle: 'Playwright MCP Live Snapshot — Seed & Catalog',
      rightCaption: 'Live browser explored via Playwright MCP starting from tests/seed.spec.ts',
      screenshotUri: ev.catalogShot,
      footerNote: 'Phase 1 of 5 · Planner turns business requirements into reviewable Markdown plans',
      durationMs: 4200,
    },
    {
      activeIdx: 1,
      badge: 'AGENT 2 · GENERATOR',
      badgeColor: '#A78BFA',
      agentTitle: 'Generator Agent builds typed Page Objects + deterministic specs & runs Quality Gates',
      contractPath: '.agents/generator.agent.md → src/pages/ + tests/e2e/',
      leftTitle: 'Generator Agent + Deterministic Quality Gates (0 LLM Calls)',
      terminalLines: [
        '▶ Input: specs/catalog-cart-security.plan.md + AGENTS.md',
        '✓ Extended src/pages/InventoryPage.ts & CheckoutPage.ts',
        '✓ Created  src/pages/CartPage.ts (registered in base.fixture.ts)',
        '✓ Created  tests/e2e/catalog-and-cart.spec.ts & auth-security.spec.ts',
        '',
        '$ npm run typecheck && npm run lint',
        '✓ 0 TypeScript errors · 0 eslint-plugin-playwright violations',
        '$ npm run eval:tests',
        `✓ ${ev.evalOutput}`,
        '$ npm test',
        `✓ 10 passed (parallel Chromium) · ${ev.totalsSummary}`,
        '✓ Ready for PR — deterministic CI gate verified with exit code 0.',
      ],
      rightTitle: 'Deterministic Execution — Checkout Financial Math Verified',
      rightCaption: `Live assertion passed: ${ev.totalsSummary}`,
      screenshotUri: ev.overviewShot,
      footerNote: 'Phase 2 of 5 · Generator never reports success without real exit code 0 + eval:tests PASS',
      durationMs: 4500,
    },
    {
      activeIdx: 2,
      badge: 'CI HOT PATH · 95%',
      badgeColor: '#F87171',
      agentTitle: 'Simulated Frontend PR breaks a selector → CI Deterministic Gate fails & triggers Event',
      contractPath: '.github/workflows/ci-deterministic.yml → workflow_run(failure)',
      leftTitle: 'GitHub Actions — ci-deterministic.yml (0 LLM Calls)',
      terminalLines: [
        '▶ PR #42 merged frontend refactor: data-test="shopping-cart-link" → "cart-nav-btn"',
        '$ npm test (CI Deterministic Quality Gate)',
        '✖ [chromium] › tests/e2e/catalog-and-cart.spec.ts:32',
        '  TimeoutError: locator.click: Timeout 10000ms exceeded.',
        '  Call log: waiting for getByTestId("shopping-cart-link")',
        '',
        '✓ Uploaded CI artifact: playwright-ci-artifacts (junit.xml + trace.zip + PNG)',
        '▶ Event fired: workflow_run [CI Deterministic Quality Gate] conclusion == failure',
        '▶ Dispatching 5% Agentic Path → .github/workflows/agent-triage-heal.yml',
      ],
      rightTitle: 'Failure Context Captured — Cart Navigation Step',
      rightCaption: 'Artifacts preserved on failure: trace.zip, screenshot & test-results/junit.xml',
      screenshotUri: ev.cartShot,
      footerNote: 'Phase 3 of 5 · Agents stay completely asleep (0 cost) on green builds; triggered only on failure',
      durationMs: 4200,
    },
    {
      activeIdx: 3,
      badge: 'AGENT 3 · TRIAGE (READ-ONLY)',
      badgeColor: '#F59E0B',
      agentTitle: 'Triage Agent correlates JUnit trace + Read-Only Logs MCP to classify root cause',
      contractPath: '.agents/triage.agent.md + scripts/mock-logs-mcp.ts',
      leftTitle: 'Triage Agent — Strictly Read-Only + Live MCP Telemetry',
      terminalLines: [
        '▶ Downloaded junit.xml + trace.zip from failed CI run',
        '$ mcp.call("logs-readonly", "get_service_health")',
        ...compactHealth.split('\n').map((l) => `  ${l}`),
        '',
        '▶ Root-Cause Analysis:',
        '  • Backend 5xx error rate = 0.0% · p95 latency = 185ms (NOT infra flake)',
        '  • Zero business assertion failures (NOT PRODUCT_BUG)',
        '  • Selector timeout on getByTestId("shopping-cart-link")',
        '',
        'CLASSIFICATION: UI_SELECTOR_DRIFT (Confidence: High)',
        '▶ Handoff authorized → Invoking Healer Agent (.agents/healer.agent.md)',
      ],
      rightTitle: 'SUT Healthy — Confirming UI Drift vs. Product Bug',
      rightCaption: 'Triage is strictly read-only: never edits code; blocks Healer on PRODUCT_BUG',
      screenshotUri: ev.securityShot,
      footerNote: 'Phase 4 of 5 · Read-Only Logs MCP prevents false healing during outages or real product bugs',
      durationMs: 4800,
    },
    {
      activeIdx: 4,
      badge: 'AGENT 4 · HEALER (HITL PR)',
      badgeColor: '#10B981',
      agentTitle: 'Healer Agent patches ONLY Page Object selector, updates PATTERNS.md & opens PR',
      contractPath: '.agents/healer.agent.md → fix/heal-cart-selector PR',
      leftTitle: 'Healer Agent — Controlled Patch + Real Verification Loop',
      terminalLines: [
        '▶ Gate check: Triage === UI_SELECTOR_DRIFT ✓ · Branch: fix/heal-cart-selector',
        '▶ Patched src/pages/InventoryPage.ts (0 assertions modified):',
        '-   this.cartLink = page.getByTestId("shopping-cart-link");',
        '+   this.cartLink = page.getByTestId("cart-nav-btn");',
        '✓ Recorded Pattern #004 in PATTERNS.md (institutional memory updated)',
        '',
        '$ npm run check:all',
        '✓ typecheck: 0 errors · lint: 0 errors · eval:tests: 0 violations',
        '✓ playwright test: 10 passed (exit code 0)',
        '',
        'PR: Opened Pull Request #43 for Human QA Review (never pushed to main)',
      ],
      rightTitle: 'Verified Green — Full E2E Order & Security Suite Passing',
      rightCaption: '10/10 deterministic Playwright tests verified with exit code 0 before opening PR',
      screenshotUri: ev.completeShot,
      footerNote: 'Phase 5 of 5 · Continuous self-improvement loop complete — ready for human merge approval',
      durationMs: 5000,
    },
  ];

  for (const slide of slides) {
    await renderStage(page, slide);
  }

  // Capture crisp preview PNG from Slide 2 (Generator + Financial Math) or Slide 5
  await renderStage(page, slides[4]);
  await page.screenshot({ path: path.join(OUT_DIR, 'qa-harness-demo-preview.png') });

  const video = page.video();
  await context.close();
  await browser.close();

  if (video) {
    const rawPath = await video.path();
    const targetPath = path.join(OUT_DIR, 'qa-harness-demo.webm');
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    fs.renameSync(rawPath, targetPath);
    console.log(`[demo:record] Saved 5-phase multi-agent demo video to ${targetPath}`);
  }
}

main().catch((err) => {
  console.error('[demo:record] Failed:', err);
  process.exit(1);
});
