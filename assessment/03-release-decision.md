# Release Decision — `v1.0.0`

## Recommendation
**SHIP-WITH-ACCEPTED-RISK (`RELEASABLE` for Staging / UAT; Production Go-Live gated on `OOS-01` Staging Smoke Test)**

## What the Release Gate Checked
Triggered by tag `v1.0.0` via `.github/workflows/release-gate.yml`:
1. Re-executed the full CI net (`.github/workflows/ci.yml` via `workflow_call`):
   - `hygiene-and-audit`: DoR gate unit tests (3/3), confidentiality & secrets scan (0 hits), `npm audit --audit-level=high` (0 vulnerabilities).
   - `web-test-and-build`: Vitest regression suite (8 tests across `findings-regression.test.tsx` and `vacancy-list.test.tsx`) + `tsc && vite build`.
   - `api-test`: RSpec suite (8 examples against PostgreSQL 16 + Redis 7).
2. Evaluated `assessment/findings.json` to confirm `open_p0_count == 0` and `open_p1_count == 0`.
3. Published `release-status.json` artifact, `release-gate` commit status, and human-readable job summary.

## Findings Summary
- **P0 Blockers:** 1 found (`F-01`) -> **1 fixed**, **0 open**.
- **P1 Majors:** 9 found (`F-02`–`F-09`, `F-12`) -> **9 fixed**, **0 open**. *(Note: `F-02` cross-tenant IDOR was recalibrated from P0 to P1 per brief definitions since the main flow works while tenant data/security isolation was broken underneath.)*
- **P2 Minors:** 3 found (`F-10`, `F-11`, `F-13`) -> **2 fixed**, **1 accepted risk** (`F-13`, categorized `ENVIRONMENT / TOOLING`).
- **P3 Cosmetic:** Out of scope / none logged as blocking.

## Why `v1.0.0` Is `RELEASABLE` (Not `BLOCKED`) Despite `OOS-01`
Live Google Gemini Live/REST audio streaming and browser `AudioWorklet` capture (`OOS-01`) cannot run in headless CI without real API credentials (forbidden in CI per R10) and physical audio hardware. Rather than blocking staging/UAT on external credentials, `v1.0.0` is released as a **verified staging candidate** with deterministic stubs in CI, and **production go-live (`G4`) is explicitly gated** on passing a live staging smoke test with real credentials and microphone/speaker hardware.

## Known Gate Limitations
1. **`findings.json` Manual Registry:** `release-gate.yml` reads `open_p0_count`/`open_p1_count` from `assessment/findings.json`, which is human-edited. Mitigation: `release-gate.yml` also re-runs all RSpec and Vitest regression tests on the tagged commit via `workflow_call` so an unfixed defect fails the build even if `findings.json` is altered, and `git log -p` review verifies no tests were weakened.
2. **Ruby `bundler-audit` Gap:** `hygiene-and-audit` runs `npm audit --audit-level=high` on `web/`, but does not yet run `bundler-audit` on `api/Gemfile.lock` (planned for next sprint).

## Residual & Accepted Risks (with Named Owners)

| ID | Severity | Description | Mitigation & Exit Condition | Named Owner |
|---|---|---|---|---|
| **F-13** | P2 (`ENVIRONMENT / TOOLING`) | Native Windows local execution of `api/` is unsupported (`puma.rb` uses process forking and local Windows hosts may lack Ruby 3.3.2 / Redis). | Run `api/` via Linux/WSL/Docker; every commit and tag is verified in Linux CI (`ubuntu-24.04` + PostgreSQL 16 + Redis 7). | Hary Kurniawan (Quality & Release Owner) |
| **OOS-01** | Info (Pre-Prod Gate) | Live Google Gemini Live/REST audio streaming and browser `AudioWorklet` capture are stubbed in headless CI. | **Mandatory Go-Live Condition:** Execute 1 live end-to-end interview smoke test in staging with real `GEMINI_API_KEY` and Chrome mic/speaker before enabling production traffic. | Hary Kurniawan (Quality & Release Owner) + Tech Lead (Staging Sign-off) |
