# Release Decision — `v1.0.2`

## Recommendation
**SHIP-WITH-ACCEPTED-RISK (`RELEASABLE_STAGING_ONLY`; Production Go-Live BLOCKED until `OOS-01` Staging Smoke Test passes)**

## What the Release Gate Checked
Triggered by tag `v1.0.2` (superseding `v1.0.1` and `v1.0.0`) via `.github/workflows/release-gate.yml`:
1. Re-executed the full CI net (`.github/workflows/ci.yml` via `workflow_call`):
   - `hygiene-and-audit`: DoR gate unit tests (3/3), confidentiality & secrets scan (0 hits), `npm audit --audit-level=high` (0 vulnerabilities).
   - `web-test-and-build`: Vitest regression suite (8 tests across `findings-regression.test.tsx` and `vacancy-list.test.tsx`) + `tsc && vite build`.
   - `api-test`: RSpec suite (8 examples against PostgreSQL 16 + Redis 7).
2. Evaluated `assessment/findings.json` to confirm `open_p0_count == 0` and `open_p1_count == 0`.
3. Published `release-status.json` artifact, `release-gate` commit status, and human-readable job summary.

## Findings Summary
- **P0 Blockers:** 1 found (`F-01`) -> **1 fixed**, **0 open**. *(Kept P0 because `Session#invite_url` pointed candidates to `:3001` API 404; candidates cannot work around a broken invite link via developer `.env` overrides.)*
- **P1 Majors:** 14 total:
  - 8 P1 code/seam defects (`F-02`–`F-09`) -> **8 fixed**, **0 open**. *(Note: `F-02` cross-tenant IDOR was recalibrated from P0 to P1 per brief definitions since the main flow works while tenant data/security isolation was broken underneath.)*
  - 5 P1 missing-input findings (`F-12A`–`F-12E`) -> **5 fixed** via `dor-gate` + `docs/specs/_TEMPLATE.md`, **0 open**.
  - 1 P1 unverified core flow in CI (`OOS-01`: live Gemini audio + WebRTC) -> **accepted risk for Staging/UAT only** (**PRODUCTION BLOCKED** until staging smoke test passes).
- **P2 Minors:** 3 found (`F-10`, `F-11`, `F-13`) -> **2 fixed**, **1 accepted risk** (`F-13`, categorized `ENVIRONMENT / TOOLING`).
- **P3 Cosmetic:** Out of scope / none logged as blocking.

## Why `v1.0.2` Is `RELEASABLE` for Staging (and Blocked for Production Until `OOS-01` Passes)
Live Google Gemini Live/REST audio streaming and browser `AudioWorklet` capture (`OOS-01`) cannot run in headless CI without real API credentials (forbidden in CI per R10) and physical audio hardware. Therefore, `v1.0.2` is released as a **verified staging candidate** with deterministic stubs in CI. **DO NOT DEPLOY TO PRODUCTION until a live staging smoke test with real `GEMINI_API_KEY` and Chrome mic/speaker hardware passes and Tech Lead co-signs Gate G4.**

## Known Gate Limitations & Governance
1. **`findings.json` Manual Registry:** `release-gate.yml` reads `open_p0_count`/`open_p1_count` from `assessment/findings.json`, which is human-edited. Mitigation: `tools/verify-findings.mjs` runs in CI to verify every `fixed` finding maps to a real test/gate reference in the codebase, `release-gate.yml` re-runs all RSpec and Vitest regression tests on the tagged commit via `workflow_call`, and `git log -p` verifies 0 weakened tests.
2. **Solo Owner Limitation (Two-Role Co-Sign Rule):** In this solo take-home format, Hary Kurniawan acts as author, tester, and Quality/Release Owner (`F-13`). In a real delivery squad, Gate G3/G4 must be co-signed by two distinct roles (e.g., Tech Lead + QA/Release Owner) so no one passes their own work downstream unchecked.
3. **Ruby `bundler-audit` Gap:** `hygiene-and-audit` runs `npm audit --audit-level=high` on `web/`, but does not yet run `bundler-audit` on `api/Gemfile.lock` (planned for next sprint).
4. **Release Tag History (`v1.0.0` -> `v1.0.1` -> `v1.0.2`):** During early pre-submission hardening, tag `v1.0.0` was re-pointed to `6e63e07` (Release Gate Run `46696123282`). Following immutable release-tag discipline, `v1.0.1` (`5dbd9b1`, Run `46819267292`) shipped the `dor-gate` and `k8s` hardening, and `v1.0.2` synchronizes `RELEASE_NOTES.md`, `assessment/01-audit.md`, `assessment/03-release-decision.md`, and `README.md` cleanly without moving prior tags.

## Residual & Accepted Risks (with Named Owners)

| ID | Severity | Description | Mitigation & Exit Condition | Named Owner |
|---|---|---|---|---|
| **F-13** | P2 (`ENVIRONMENT / TOOLING`) | Native Windows local execution of `api/` is unsupported (`puma.rb` uses process forking and local Windows hosts may lack Ruby 3.3.2 / Redis). | Run `api/` via Linux/WSL/Docker; every commit and tag is verified in Linux CI (`ubuntu-24.04` + PostgreSQL 16 + Redis 7). | Hary Kurniawan (Quality & Release Owner) |
| **OOS-01** | **P1** (Staging Accepted Risk / Prod Blocked) | Live Google Gemini Live/REST audio streaming and browser `AudioWorklet` capture are stubbed in headless CI. | **Mandatory Go-Live Condition:** Execute 1 live end-to-end interview smoke test in staging with real `GEMINI_API_KEY` and Chrome mic/speaker before enabling production traffic. | Hary Kurniawan (Quality & Release Owner) + Assigned Tech Lead (Role Placeholder — solo case-study brief) |
