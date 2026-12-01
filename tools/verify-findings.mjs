#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const findingsPath = path.join(ROOT, "assessment", "findings.json");
const data = JSON.parse(fs.readFileSync(findingsPath, "utf8"));
const findings = data.findings || [];

const testFiles = [
  "api/spec/requests/tenant_isolation_spec.rb",
  "api/spec/requests/assessments_and_sessions_spec.rb",
  "api/spec/services/fit_gap_engine_spec.rb",
  "web/src/__tests__/findings-regression.test.tsx",
  "web/src/__tests__/vacancy-list.test.tsx",
  "tools/dor-gate.test.mjs",
];

// Extract only actual test titles (JS it/test(...) and Ruby RSpec it '...' do) so comments cannot satisfy traceability
const testTitles = [];
for (const rel of testFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, "utf8");
  for (const m of content.matchAll(/(?:^|\s)(?:it|test)\s*(?:\(\s*|\s+)["'`]([^"'`]+)["'`]/gm)) {
    testTitles.push(m[1]);
  }
}

const errors = [];
for (const f of findings) {
  if (f.status === "accepted_risk") {
    if (f.severity === "P0") {
      errors.push(`${f.id}: P0 findings cannot be accepted_risk`);
    }
    if (!f.owner || !f.owner.trim()) {
      errors.push(`${f.id}: accepted_risk requires a named owner`);
    }
  }

  if (f.status === "fixed") {
    if (!f.check_id || !f.check_id.trim()) {
      errors.push(`${f.id}: marked fixed but missing check_id`);
      continue;
    }

    const isDorGate = f.check_id === "dor-gate";
    const hasTitleMatch = isDorGate
      ? fs.existsSync(path.join(ROOT, "tools", "dor-gate.mjs")) &&
        testTitles.some((t) => /BLOCKED fixture|PASSING fixture/i.test(t))
      : testTitles.some((t) => t.includes(f.id) || t.includes(f.check_id));

    if (!hasTitleMatch) {
      errors.push(`${f.id}: marked fixed (check_id=${f.check_id}) but no matching it()/test() title found`);
    }

    if (f.fix_commit) {
      try {
        execSync(`git cat-file -e ${f.fix_commit}^{commit}`, { stdio: "ignore" });
      } catch {
        errors.push(`${f.id}: fix_commit ${f.fix_commit} does not exist in git history`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error("Findings verification FAILED:\n" + errors.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}
console.log(
  `Findings verification PASSED: ${findings.filter((f) => f.status === "fixed").length} fixed findings verified against test titles & commits.`
);
