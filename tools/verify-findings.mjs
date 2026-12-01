#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const findingsPath = path.join(ROOT, "assessment", "findings.json");
const data = JSON.parse(fs.readFileSync(findingsPath, "utf8"));
const findings = data.findings || [];

const searchFiles = [
  "api/spec/requests/tenant_isolation_spec.rb",
  "api/spec/requests/assessments_and_sessions_spec.rb",
  "api/spec/services/fit_gap_engine_spec.rb",
  "web/src/__tests__/findings-regression.test.tsx",
  "web/src/__tests__/vacancy-list.test.tsx",
  "tools/dor-gate.mjs",
  "tools/dor-gate.test.mjs",
];

const corpus = searchFiles
  .map((rel) => {
    const full = path.join(ROOT, rel);
    return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : "";
  })
  .join("\n");

const errors = [];
for (const f of findings) {
  if (f.status === "fixed") {
    if (!f.check_id || !f.check_id.trim()) {
      errors.push(`${f.id}: marked fixed but missing check_id`);
      continue;
    }
    const baseId = f.id.replace(/[A-Z]$/, "");
    const hasTrace = corpus.includes(f.id) || corpus.includes(baseId) || corpus.includes(f.check_id);
    if (!hasTrace) {
      errors.push(`${f.id}: marked fixed (check_id=${f.check_id}) but no matching test/gate reference found in suite`);
    }
  }
}

if (errors.length > 0) {
  console.error("Findings verification FAILED:\n" + errors.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}
console.log(`Findings verification PASSED: all ${findings.filter((f) => f.status === "fixed").length} fixed findings trace to real tests/gates.`);
