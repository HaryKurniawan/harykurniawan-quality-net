#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IGNORE_DIRS = new Set([".git", "node_modules", "dist", "tmp", "log", "storage"]);

const FORBIDDEN_PATTERNS = [
  { name: "company_name", re: /\brakamin\b/i },
  { name: "google_api_key", re: /AIza[0-9A-Za-z_-]{20,}/ },
  { name: "private_key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "github_token", re: /\bgh[po]_[A-Za-z0-9]{20,}/ },
  { name: "aws_key", re: /\bAKIA[0-9A-Z]{16}\b/ },
];

const FORBIDDEN_FILES = new Set([".env", "application.yml", "master.key", "vertex_ai_credentials.json"]);

function walk(dir, hits) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, hits);
    } else {
      const rel = path.relative(ROOT, full).replace(/\\/g, "/");
      if (FORBIDDEN_FILES.has(entry.name)) {
        hits.push(`${rel}: forbidden secret/env file present in tree`);
        continue;
      }
      if (rel === "tools/hygiene-check.mjs") continue;
      const text = fs.readFileSync(full, "utf8");
      for (const pat of FORBIDDEN_PATTERNS) {
        if (pat.re.test(text)) {
          hits.push(`${rel}: matched ${pat.name}`);
        }
      }
    }
  }
}

const hits = [];
walk(ROOT, hits);
if (hits.length > 0) {
  console.error("Hygiene check FAILED:\n" + hits.map((h) => `  - ${h}`).join("\n"));
  process.exit(1);
}
console.log("Hygiene check PASSED: 0 forbidden names or secret patterns found.");
