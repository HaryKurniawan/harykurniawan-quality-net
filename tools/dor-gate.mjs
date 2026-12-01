#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const PLACEHOLDER_PATTERNS = [
  /<feature>/i,
  /<replace-with/i,
  /<describe /i,
  /<P0\s*\|/i,
  /<what problem/i,
  /<initial state/i,
  /<action/i,
  /<expected/i,
  /\bTBD\b/i,
  /\bTODO\b/i,
];

function isPlaceholder(text) {
  if (!text || !text.trim()) return true;
  return PLACEHOLDER_PATTERNS.some((re) => re.test(text));
}

export function isExemptChange(changedFiles) {
  if (!changedFiles || changedFiles.length === 0) return false;
  return changedFiles.every((file) => {
    const f = file.replace(/\\/g, "/");
    return (
      f.startsWith("assessment/") ||
      f.startsWith("docs/") ||
      (!f.startsWith(".github/") && f.endsWith(".md"))
    );
  });
}

function isSourceCodeFile(file) {
  const f = file.replace(/\\/g, "/");
  if (isTestFile(f)) return false;
  return (
    f.startsWith("api/app/") ||
    f.startsWith("api/config/") ||
    f.startsWith("api/db/") ||
    f.startsWith("web/src/") ||
    f.startsWith("web/.env")
  );
}

function isTestFile(file) {
  const f = file.replace(/\\/g, "/");
  return (
    f.startsWith("api/spec/") ||
    f.endsWith("_spec.rb") ||
    f.startsWith("web/src/__tests__/") ||
    /\.(test|spec)\.(ts|tsx|js|jsx|mjs)$/.test(f)
  );
}

function extractSection(markdown, heading) {
  const regex = new RegExp(`^##+\\s+${heading}\\s*$`, "im");
  const match = regex.exec(markdown);
  if (!match) return "";
  const rest = markdown.slice(match.index + match[0].length);
  const nextHeading = /^##+\s+/m.exec(rest);
  return (nextHeading ? rest.slice(0, nextHeading.index) : rest).trim();
}

export function evaluateDor({ prBody = "", changedFiles = [], repoRoot = process.cwd() }) {
  const failures = [];

  if (isExemptChange(changedFiles)) {
    return {
      ok: true,
      exempt: true,
      failures: [],
      message: "EXEMPT: Docs/assessment/CI-config-only change; DoR code gate skipped.",
    };
  }

  // 1. Linked spec file in PR body
  const specMatch = prBody.match(/docs\/specs\/([a-zA-Z0-9._-]+\.md)/);
  if (!specMatch || specMatch[1] === "_TEMPLATE.md") {
    failures.push(
      "Missing linked spec file: PR body must reference a real spec at `docs/specs/<feature>.md` (not `_TEMPLATE.md`)."
    );
  } else {
    const specRelPath = `docs/specs/${specMatch[1]}`;
    const specAbsPath = path.join(repoRoot, specRelPath);
    if (!fs.existsSync(specAbsPath)) {
      failures.push(`Linked spec file does not exist: \`${specRelPath}\`.`);
    } else {
      const specContent = fs.readFileSync(specAbsPath, "utf8");
      const specPrd = extractSection(specContent, "Spec\\s*/\\s*PRD");
      const acSection = extractSection(specContent, "Acceptance Criteria");
      const designSection = extractSection(specContent, "Design Plan");

      if (isPlaceholder(specPrd)) {
        failures.push(`Spec \`${specRelPath}\` is missing a filled \`## Spec / PRD\` section.`);
      }
      if (
        isPlaceholder(acSection) ||
        !/given/i.test(acSection) ||
        !/when/i.test(acSection) ||
        !/then/i.test(acSection)
      ) {
        failures.push(
          `Spec \`${specRelPath}\` must include \`## Acceptance Criteria\` with Given / When / Then.`
        );
      }
      if (isPlaceholder(designSection)) {
        failures.push(`Spec \`${specRelPath}\` is missing a filled \`## Design Plan\` section.`);
      }

      const touchedSource = changedFiles.filter(isSourceCodeFile);
      if (touchedSource.length > 0) {
        const lowerSpec = specContent.toLowerCase();
        const hasRelevance = touchedSource.some((f) => {
          const stem = path.basename(f, path.extname(f)).toLowerCase();
          const area = f.split("/")[0].toLowerCase();
          return lowerSpec.includes(stem) || lowerSpec.includes(area);
        });
        if (!hasRelevance) {
          failures.push(
            `Spec \`${specRelPath}\` does not mention any changed area/file stem (${touchedSource.slice(0, 2).join(", ")}).`
          );
        }
      }
    }
  }

  // 2. Design plan section in PR body
  const prDesign = extractSection(prBody, "(?:2\\.\\s*)?Design Plan");
  const cleanPrDesign = prDesign.replace(/<!--[\s\S]*?-->/g, "").trim();
  if (isPlaceholder(cleanPrDesign)) {
    failures.push(
      "Missing Design Plan in PR body: fill out section `### 2. Design Plan` without placeholder text."
    );
  }

  // 3. Risk & rollback note in PR body
  const prRisk = extractSection(prBody, "(?:4\\.\\s*)?Risk & Rollback");
  if (isPlaceholder(prRisk) || !/P[0-3]/i.test(prRisk)) {
    failures.push(
      "Missing Risk & Rollback in PR body: specify severity touched (P0-P3) and rollback note."
    );
  }

  // 4. Source code changed => test file must be changed/added
  const touchedSource = changedFiles.filter(isSourceCodeFile);
  const touchedTests = changedFiles.filter(isTestFile);
  if (touchedSource.length > 0 && touchedTests.length === 0) {
    failures.push(
      `Source files changed (${touchedSource.slice(0, 3).join(", ")}${
        touchedSource.length > 3 ? ", ..." : ""
      }) without any test file added/updated (\`api/spec/**\`, \`web/src/__tests__/**\`, or \`*.test.*\`).`
    );
  }

  if (failures.length > 0) {
    return {
      ok: false,
      exempt: false,
      failures,
      message: [
        "DoR Gate BLOCKED this PR:",
        ...failures.map((f, i) => `  ${i + 1}. ${f}`),
        "",
        "How to fix:",
        "  - Copy `docs/specs/_TEMPLATE.md` to `docs/specs/<feature>.md` and fill out Spec/PRD, Given/When/Then AC, and Design Plan.",
        "  - Link `docs/specs/<feature>.md` in the PR description and complete Design Plan + Risk & Rollback.",
        "  - Add or update at least one automated test when changing `api/` or `web/` source files.",
      ].join("\n"),
    };
  }

  return {
    ok: true,
    exempt: false,
    failures: [],
    message: "DoR Gate PASSED: spec, acceptance criteria, design plan, risk note, and test coverage verified.",
  };
}

// CLI entrypoint
if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("dor-gate.mjs")) {
  const prBody = process.env.PR_BODY || "";
  let changedFiles = [];

  if (process.env.CHANGED_FILES) {
    changedFiles = process.env.CHANGED_FILES.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } else if (process.env.GITHUB_BASE_REF) {
    const out = execSync(`git diff --name-only origin/${process.env.GITHUB_BASE_REF}...HEAD`, {
      encoding: "utf8",
    });
    changedFiles = out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }

  const result = evaluateDor({ prBody, changedFiles, repoRoot: process.cwd() });
  console.log(result.message);
  process.exit(result.ok ? 0 : 1);
}
