#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = process.cwd();

function run(label, cmd, args, cwd = ROOT) {
  console.log(`\n=== ${label} ===`);
  const res = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
  return res.status === 0;
}

const results = [];
results.push(["dor-gate unit tests", run("DoR Gate Tests", "node", ["--test", "tools/dor-gate.test.mjs"])]);
results.push(["findings traceability check", run("Findings Verification", "node", ["tools/verify-findings.mjs"])]);
results.push(["hygiene & secrets check", run("Hygiene Check", "node", ["tools/hygiene-check.mjs"])]);
results.push(["web tests (Vitest)", run("Web Tests", "npm", ["test"], path.join(ROOT, "web"))]);
results.push(["web build (tsc + vite)", run("Web Build", "npm", ["run", "build"], path.join(ROOT, "web"))]);

const bundleCheck = spawnSync("bundle", ["-v"], { shell: process.platform === "win32", stdio: "ignore" });
if (bundleCheck.status === 0) {
  results.push(["api tests (RSpec)", run("API RSpec", "bundle", ["exec", "rspec"], path.join(ROOT, "api"))]);
} else {
  console.log("\n=== API RSpec ===\nSkipped locally (Ruby/Bundler not installed on host; runs in Linux CI).");
}

console.log("\n=== Summary ===");
let allOk = true;
for (const [name, ok] of results) {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) allOk = false;
}
process.exit(allOk ? 0 : 1);
