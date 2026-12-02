import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { evaluateDor } from "./dor-gate.mjs";

test("BLOCKED fixture: rejects PR with source changes, no spec, and no tests", () => {
  const res = evaluateDor({
    prBody: "## 2. Design Plan\n<replace-with-design-plan>\n",
    changedFiles: ["api/app/models/portfolio.rb"],
    repoRoot: process.cwd(),
  });

  assert.equal(res.ok, false);
  assert.ok(res.failures.some((f) => /Missing linked spec file/i.test(f)));
  assert.ok(res.failures.some((f) => /without any test file/i.test(f)));
});

test("PASSING fixture: accepts PR with valid spec, AC, design plan, risk note, and test file", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dor-pass-"));
  const specDir = path.join(tmpDir, "docs", "specs");
  fs.mkdirSync(specDir, { recursive: true });
  fs.writeFileSync(
    path.join(specDir, "sample-fix.md"),
    `# Feature Spec: Sample Fix

## Spec / PRD
- **Problem statement:** Fix tenant scoping on portfolios.

## Acceptance Criteria
- **Given** a portfolio belonging to Tenant B
- **When** Tenant A requests it
- **Then** the API returns 404 Not Found.

## Design Plan
- **API / DB changes:** Scope Portfolio lookup through Session in \`api/app/controllers/api/v1/portfolios_controller.rb\`.
`,
    "utf8"
  );

  const res = evaluateDor({
    prBody: `
### 1. Linked Spec & Acceptance Criteria
- [x] Linked spec file: \`docs/specs/sample-fix.md\`

### 2. Design Plan
Scope Portfolio lookup through Session tenant scope.

### 4. Risk & Rollback
- **Severity touched:** P0
- **Risk / Rollback note:** Revert single controller change.
`,
    changedFiles: ["api/app/controllers/api/v1/portfolios_controller.rb", "api/spec/requests/portfolios_spec.rb"],
    repoRoot: tmpDir,
  });

  assert.equal(res.ok, true, res.message);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("EXEMPT fixture: allows docs-only changes without test files", () => {
  const res = evaluateDor({
    prBody: "",
    changedFiles: ["assessment/01-audit.md", "README.md"],
    repoRoot: process.cwd(),
  });
  assert.equal(res.ok, true);
  assert.equal(res.exempt, true);
});

test("BLOCKED fixture: rejects PR when linked spec only mentions top-level area, not changed file stem", () => {
  const res = evaluateDor({
    prBody: `
### 1. Linked Spec & Acceptance Criteria
- [x] Linked spec file: \`docs/specs/vacancy-empty-hint.md\`

### 2. Design Plan
Unrelated change to SkillPicker.

### 4. Risk & Rollback
- **Severity touched:** P2
- **Risk / Rollback note:** Revert component change.
`,
    changedFiles: ["web/src/components/assessment/SkillPicker.tsx", "web/src/__tests__/findings-regression.test.tsx"],
    repoRoot: process.cwd(),
  });

  assert.equal(res.ok, false);
  assert.ok(res.failures.some((f) => /does not mention any changed file stem/i.test(f)));
});
