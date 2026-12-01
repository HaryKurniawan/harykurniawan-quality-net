# Execution Plan — Quality Net & Release Hardening

## Goal
Assess the two-service platform (`api/` Rails 7 + PostgreSQL + Redis/Sidekiq, `web/` React 18 + TypeScript + Vite), establish an enforced Definition of Ready/Done gate and automated regression net, fix all P0/P1 defects with red-to-green proof in CI, demonstrate the gate with a blocked and a passing PR, and ship a gated `v1.0.0` release.

## Phases
1. **Phase 0 — Setup & Sanitation (Done)**: Neutralized company/product/client names and upstream URLs before `git init`, verified zero secrets/env files in tree, initialized clean `main` branch, created public repo `harykurniawan-quality-net`, verified `web/` `npm install` + `tsc && vite build`.
2. **Phase 1 — Assess (`assessment/01-audit.md`, `assessment/findings.json`)**: Deep static + contract audit across `api/`, `web/`, schema/migrations, auth/tenancy, and API-to-web seams.
3. **Phase 2 — Build the Net (Red Proof)**:
   - Workflow gate: `.github/pull_request_template.md`, `docs/specs/_TEMPLATE.md`, `tools/dor-gate.mjs` (+ unit tests for blocked/passing fixtures), `dor-gate` CI job.
   - Test/CI net: RSpec suite in `api/spec/` (PostgreSQL + Redis in CI), Vitest suite in `web/src/__tests__/`, contract/seam tests, `npm audit`, secret/confidentiality grep check.
   - Push to `main` and capture RED CI run URL before fixing any defect.
4. **Phase 3 — Fix to Green**: Fix P0 then P1 defects one focused commit per defect (`fix(F-xx): ...`), verify CI turns GREEN without weakening any assertion.
5. **Phase 4 — Demonstrate Gate**: Open `PR-BLOCKED` (no spec/tests -> `dor-gate` RED) and `PR-PASSING` (spec + AC + design plan + tests -> all checks GREEN).
6. **Phase 5 & 6 — Release & Final Check**: `.github/workflows/release-gate.yml` (reusing CI via `workflow_call`, reading `assessment/findings.json`, publishing `release-status.json` + job summary), `RELEASE_NOTES.md`, `v1.0.0` tag, `assessment/03-release-decision.md`, `assessment/notes-ai-usage.md`, update `01-audit.md` final statuses, run Phase 6 verification.
