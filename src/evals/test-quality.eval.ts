import fs from 'node:fs';
import path from 'node:path';

export interface EvalViolation {
  file: string;
  line: number;
  rule: string;
  message: string;
}

interface RuleCheck {
  id: string;
  pattern: RegExp;
  message: string;
}

const LINE_RULES: RuleCheck[] = [
  {
    id: 'no-wait-for-timeout',
    pattern: /\bwaitForTimeout\s*\(/,
    message: 'Hard sleeps (waitForTimeout) are forbidden. Use web-first assertions instead.',
  },
  {
    id: 'no-focused-test',
    pattern: /\b(?:test|describe)\.only\s*\(/,
    message: 'Focused tests (.only) must never be committed.',
  },
  {
    id: 'no-absolute-xpath',
    pattern: /(?:xpath=|['"`]\/\/[a-zA-Z*]+\[\d+\]|['"`]\/html\/)/,
    message: 'Brittle XPath selectors are forbidden. Prefer getByRole, getByLabel, or getByTestId.',
  },
  {
    id: 'no-deprecated-wait-for-selector',
    pattern: /\bwaitForSelector\s*\(/,
    message: 'Deprecated page.waitForSelector() is forbidden. Use auto-waiting locators.',
  },
  {
    id: 'no-force-click',
    pattern: /\{\s*force\s*:\s*true\s*\}/,
    message: 'Using { force: true } masks real UI bugs and is forbidden.',
  },
];

const ASSERTION_SIGNATURES =
  /\b(?:expect|expectLoaded|expectOrderCompleted|expectCheckoutError|expectError|expectCartCount|expectCartEmpty|expectCartItemVisible|expectOverviewVisible|assertHealthy)\s*\(/;

function collectTestFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTestFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.spec.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

export function auditTestsDirectory(testsRoot: string): {
  scannedFiles: number;
  violations: EvalViolation[];
} {
  const files = collectTestFiles(testsRoot);
  const violations: EvalViolation[] = [];

  for (const filePath of files) {
    const relPath = path.relative(process.cwd(), filePath).replace(/\\/g, '/');
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split(/\r?\n/);

    // 1. Line-by-line anti-pattern checks
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;

      for (const rule of LINE_RULES) {
        if (rule.pattern.test(line)) {
          violations.push({
            file: relPath,
            line: idx + 1,
            rule: rule.id,
            message: rule.message,
          });
        }
      }
    });

    // 2. Ensure every spec file uses assertions (prevents empty/no-op AI tests)
    const testBlockCount = (content.match(/\btest\s*\(/g) ?? []).length;
    if (testBlockCount > 0 && !ASSERTION_SIGNATURES.test(content)) {
      violations.push({
        file: relPath,
        line: 1,
        rule: 'require-assertions',
        message: 'Test file contains test() blocks without any expect() or Page Object assertion.',
      });
    }

    // 3. Enforce fixture discipline in tests/e2e/
    if (relPath.startsWith('tests/e2e/') && content.includes("from '@playwright/test'")) {
      violations.push({
        file: relPath,
        line: 1,
        rule: 'use-base-fixture',
        message: 'E2E specs must import test/expect from src/fixtures/base.fixture.js, not raw @playwright/test.',
      });
    }
  }

  return { scannedFiles: files.length, violations };
}

function main(): void {
  const testsRoot = path.resolve(process.cwd(), 'tests');
  const { scannedFiles, violations } = auditTestsDirectory(testsRoot);

  if (scannedFiles === 0) {
    console.error('[eval:tests] FAIL — No *.spec.ts files found under tests/.');
    process.exit(1);
  }

  if (violations.length > 0) {
    console.error(`[eval:tests] FAIL — Found ${violations.length} quality violation(s):\n`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.message}`);
    }
    process.exit(1);
  }

  console.log(
    `[eval:tests] PASS — Audited ${scannedFiles} spec file(s) with 0 AI-antipattern violations.`,
  );
}

main();
