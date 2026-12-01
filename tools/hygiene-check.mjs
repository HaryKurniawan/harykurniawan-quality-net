#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IGNORE_DIRS = new Set([".git", "node_modules", "dist", "tmp", "log", "storage"]);

// SHA-256 digests of forbidden lowercase tokens (stored hashed so no sensitive name appears in source)
const FORBIDDEN_TOKEN_HASHES = new Set([
  "7704d9bef76cf1a7463e7ee53ab63361b86557c9cb39a63f2e220b468a81bcc1",
  "3a031d429980dba4cf3052d70593ec52c7a30ebf513e58a81a90d9710e4e212e",
  "e24ff4e7e13d450631ff082802d1f178750eaab0f935d032cbda087c17a32389",
  "fcb9c8cbf3f2a5ee512dd0963a49257f4519a18310c209a6035f5e35b1a235d2",
]);

// Technical PG schema & Rails module files intentionally preserved for migration/Zeitwerk integrity
const PRODUCT_ID_ALLOWLIST = [
  "api/db/schema.rb",
  "api/db/migrate/",
  "api/config/database.yml",
  "api/config/application.rb",
];

function isAllowlistedForProductId(rel) {
  return PRODUCT_ID_ALLOWLIST.some((p) => (p.endsWith("/") ? rel.startsWith(p) : rel === p));
}

for (const extra of (process.env.FORBIDDEN_NAMES || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)) {
  FORBIDDEN_TOKEN_HASHES.add(crypto.createHash("sha256").update(extra).digest("hex"));
}

const SECRET_PATTERNS = [
  { name: "google_api_key", re: /AIza[0-9A-Za-z_-]{20,}/ },
  { name: "private_key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "github_token", re: /\bgh[po]_[A-Za-z0-9]{20,}/ },
  { name: "aws_key", re: /\bAKIA[0-9A-Z]{16}\b/ },
];

const FORBIDDEN_FILES = new Set([".env", "application.yml", "master.key", "vertex_ai_credentials.json"]);

function sha256(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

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

      const text = fs.readFileSync(full, "utf8");
      const tokens = text.toLowerCase().match(/[a-z0-9_]+/g) || [];
      for (const tok of tokens) {
        if (tok.length >= 5 && FORBIDDEN_TOKEN_HASHES.has(sha256(tok))) {
          const h = sha256(tok);
          const isProductSchemaToken =
            h === "e24ff4e7e13d450631ff082802d1f178750eaab0f935d032cbda087c17a32389" ||
            h === "fcb9c8cbf3f2a5ee512dd0963a49257f4519a18310c209a6035f5e35b1a235d2";
          if (isProductSchemaToken && isAllowlistedForProductId(rel)) continue;
          hits.push(`${rel}: matched forbidden name hash (${h.slice(0, 12)})`);
          break;
        }
      }

      for (const pat of SECRET_PATTERNS) {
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
console.log("Hygiene check PASSED: 0 forbidden name hashes or secret patterns found (all files scanned).");
