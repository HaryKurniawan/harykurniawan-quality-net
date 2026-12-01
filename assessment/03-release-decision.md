# Release Decision — `v1.0.0`

## Recommendation
**SHIP-WITH-ACCEPTED-RISK (`RELEASABLE`)**

## What the Release Gate Checked
Triggered by tag `v1.0.0` via `.github/workflows/release-gate.yml`:
1. Re-executed the full CI net (`.github/workflows/ci.yml` via `workflow_call`):
   - `hygiene-and-audit`: DoR gate unit tests (3/3), confidentiality & secrets scan (0 hits), `npm audit --audit-level=high` (0 vulnerabilities).
   - `web-test-and-build`: Vitest regression suite (8 tests across `findings-regression.test.tsx` and `vacancy-list.test.tsx`) + `tsc && vite build`.
   - `api-test`: RSpec suite (8 examples against PostgreSQL 16 + Redis 7).
2. Evaluated `assessment/findings.json` to confirm `open_p0_count == 0` and `open_p1_count == 0`.
3. Published `release-status.json` artifact, `release-gate` commit status, and human-readable job summary.

## Findings Summary
- **P0 Blockers:** 2 found (`F-01`, `F-02`) -> **2 fixed**, **0 open**.
- **P1 Majors:** 8 found (`F-03`–`F-09`, `F-12`) -> **8 fixed**, **0 open**.
- **P2 Minors:** 3 found (`F-10`, `F-11`, `F-13`) -> **2 fixed**, **1 accepted risk** (`F-13`).

## Residual & Accepted Risks (with Named Owners)

| ID | Severity | Description | Mitigation | Named Owner |
|---|---|---|---|---|
| **F-13** | P2 | Native Windows local execution of `api/` is unsupported (`puma.rb` uses process forking and local Windows hosts may lack Ruby 3.3.2 / Redis). | Run `api/` via Linux/WSL/Docker; every commit and tag is verified in Linux CI (`ubuntu-24.04` + PostgreSQL 16 + Redis 7). | `platform-engineering` |
| **OOS-01** | Info | Live Google Gemini Live/REST audio streaming and browser `AudioWorklet` capture are not exercised in headless CI. | `Gemini::HttpClient` is deterministically stubbed in `fit_gap_engine_spec.rb`; live smoke test with real credentials required in staging before client demo. | `qa-and-release-engineering` |
