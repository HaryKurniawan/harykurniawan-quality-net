# Quality System & Gate Architecture

## 1. How to Run Locally & in CI

### One-Command Local Run
From the repository root:
```bash
node tools/run-quality-net.mjs
```
This runs:
1. `node --test tools/dor-gate.test.mjs` — DoR/DoD gate unit tests (blocked, passing, and exempt fixtures)
2. `node tools/hygiene-check.mjs` — Confidentiality & secret-pattern scan
3. `npm --prefix web test` — Vitest unit & API↔Web seam regression tests
4. `npm --prefix web run build` — TypeScript check (`tsc`) + Vite production bundle
5. `bundle exec rspec` in `api/` (automatically executed if Ruby/Bundler is installed locally; always executed in Linux CI against PostgreSQL 16 + Redis 7)

### CI Execution
`.github/workflows/ci.yml` runs on every `push` to `main`, every `pull_request` to `main`, and via `workflow_call` from `.github/workflows/release-gate.yml`:
- `dor-gate` (PRs only)
- `hygiene-and-audit`
- `web-test-and-build`
- `api-test` (PostgreSQL 16 + Redis 7 services)

---

## 2. What Each Check Protects (and Deliberately Does NOT Cover)

| Check | What it protects | What it deliberately does NOT cover |
|---|---|---|
| `dor-gate` (`tools/dor-gate.mjs`) | Ensures every code or CI-workflow PR links a real `docs/specs/<feature>.md` with `Spec / PRD`, Given/When/Then `Acceptance Criteria`, `Design Plan`, Risk/Rollback note, at least one test file change, and a file-stem relevance check (spec must mention at least one changed file stem; top-level `web`/`api` folder names alone are not accepted). | Docs-only/assessment PRs (`assessment/**`, `docs/**`, non-`.github/` `*.md`) are exempted. `.github/` workflow changes are **not** exempted. **Known limitation:** filename-stem matching is still a lightweight heuristic rather than deep semantic review. **Branch protection on `main`** is enabled requiring `DoR / DoD Gate`, `Hygiene & Dependency Audit`, `Web Tests & Build`, and `API RSpec Suite` (`strict: true`). |
| `dor-gate.test.mjs` | Verifies the gate itself rejects missing spec/tests and accepts valid/exempt PRs. | GitHub API / live PR event payload parsing (covered by PR demo in Phase 4). |
| `hygiene-and-audit` | Blocks accidental commits of `.env`/credential files, API keys/tokens, hashed company/upstream tokens (`tools/hygiene-check.mjs`, scanning every file including itself), high/critical npm CVEs, and verifies via `tools/verify-findings.mjs` that every `fixed` finding maps to a real `it()`/`test()` title and valid `fix_commit`. | Ruby `bundler-audit` for `api/Gemfile.lock` is a known gap not yet included in CI (only `web` `npm audit` runs automatically); historical commits are verified via `git log -p`. |
| `web-test-and-build` (Vitest + `tsc` + `vite build`) | Protects TypeScript compilation, bundle integrity, `F-01` **configuration-contract check** (reads `puma.rb`, `.env.example`, `api.ts`), and `F-04`, `F-05`, `F-06`, `F-07`, `F-08`, `F-11` behavioral/seam tests. | `F-01` in Vitest is a static config-contract check rather than a live runtime test (behavioral coverage is in `F-02`–`F-07`). Real browser WebRTC/`AudioWorklet` capture and live WebSockets are out of scope. |
| `api-test` (RSpec + PG16 + Redis7) | Protects multi-tenant isolation (`F-02`), fail-closed tenant resolution (`F-03`), invite URL contract (`F-01`), async prompt status (`F-09`), `FitGap::Engine` persistence (`F-04`), `Coverage::StateEngine` probe gate, and `Sessions::EndHandler` DB state. | Live Google Gemini Live/REST API calls (stubbed deterministically), Sidekiq worker concurrency under load, Kubernetes manifests. |

---

## 3. How to Add a New Spec or Check
1. Copy `docs/specs/_TEMPLATE.md` to `docs/specs/<feature>.md` and fill out `Spec / PRD`, `Acceptance Criteria` (Given/When/Then), and `Design Plan`.
2. Add an API spec in `api/spec/` or a Web/seam test in `web/src/__tests__/` tagged with the finding or feature ID.
3. Reference `docs/specs/<feature>.md` in the PR description using `.github/pull_request_template.md`.

---

## 4. Assumptions
- `api/` tests require PostgreSQL 16 (`pgcrypto` + `plpgsql` + the platform schema) and Redis 7, provided as service containers in GitHub Actions (`ubuntu-24.04`).
- `Gemini::HttpClient` is stubbed in unit/service tests (`R10` — no live external credentials).
- Docs-only, `/assessment`, and `.github/` config-only PRs are exempted from `dor-gate`'s test-file requirement because they do not alter runtime `api/` or `web/` code.

## 4.1 Bidirectional Traceability Matrix (G3)

| Spec / Requirement / Finding | Direction | Automated Test / Gate |
|---|---|---|
| `docs/specs/vacancy-empty-hint.md` (AC: empty state renders Fit/Gap guidance) | Spec &harr; Test | `web/src/__tests__/vacancy-list.test.tsx` (`VacancyListPage`) |
| `F-01` (Port 3001 + `invite_url` Web host) | Finding &harr; Test | `web/src/__tests__/findings-regression.test.tsx` (`F-01`) &amp; `api/spec/requests/assessments_and_sessions_spec.rb` (`F-01`) |
| `F-02`, `F-03` (Tenant isolation + fail-closed `Organization.identify`) | Finding &harr; Test | `api/spec/requests/tenant_isolation_spec.rb` (`F-02`, `F-03`) |
| `F-04` (`FitGap::Engine` `required_level` + `is_override` &harr; `ComparisonTable`) | Finding &harr; Test | `api/spec/services/fit_gap_engine_spec.rb` (`F-04`) &amp; `web/src/__tests__/findings-regression.test.tsx` (`F-04`) |
| `F-05`, `F-06`, `F-07`, `F-08`, `F-11` (UI/Seam contracts) | Finding &harr; Test | `web/src/__tests__/findings-regression.test.tsx` (`F-05`–`F-08`, `F-11`) |
| `F-09`, `F-10` + `StateEngine` / `EndHandler` invariants | Finding &harr; Test | `api/spec/requests/assessments_and_sessions_spec.rb` |
| `F-12` (Enforced DoR/DoD inputs on PRs) | Finding &harr; Gate | `tools/dor-gate.mjs` + `tools/dor-gate.test.mjs` (3 fixtures) |

---

## 5. Red-to-Green Proof

**RED Run (before any defect fixes):**
- URL: https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079 (commit `9d79a82`)
- `Web Tests & Build`: **RED** — 7/7 tests failed (`F-01`, `F-04`, `F-05`, `F-06`, `F-07`, `F-08`, `F-11`).
- `API RSpec Suite`: **RED** — 8 examples, 6 failures (`F-01`, `F-02`, `F-03`, `F-04`, `F-09`, `F-10` failed; 2 core invariant tests passed).
- `Hygiene & Dependency Audit`: **GREEN** (0 secrets/company names, 0 high/critical CVEs).

**GREEN Run (after root-cause fixes only, zero weakened/skipped assertions):**
- URL: https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087 (commit `df11080`)
- `API RSpec Suite`: **GREEN** (8/8 examples passed in 41s against PostgreSQL 16 + Redis 7).
- `Web Tests & Build`: **GREEN** (7/7 Vitest tests on initial GREEN proof `df11080`, plus `tsc && vite build` in 22s; increased to 8/8 after PR #2 added `vacancy-list.test.tsx`).
- `Hygiene & Dependency Audit`: **GREEN** (13s).

| Finding | Red Run | Fix Commit | Green Run | What Changed |
|---|---|---|---|---|
| `F-01` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `c2eba2e` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Aligned `web/.env.example` & `api.ts` to `:3001`; `Session#invite_url` uses `WEB_BASE_URL` (`:5173`) |
| `F-02` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `0d2ce68` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Scoped `Portfolio` and `PortfolioSkill` lookups through `Session.all` (`TenantScoped`) |
| `F-03` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `31b7843` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Removed `default_organization` fallback in `Organization.identify` |
| `F-04` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `f444417` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Added `required_level` & `is_override` in `FitGap::Engine` and fallback in `ComparisonTable`/`PdfGenerator` |
| `F-05` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `d08e4c7` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Preserved string `skill_id` in `SkillPicker` and fixed `types/index.ts` |
| `F-06` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `3d1e44a` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Tracked removed persisted skill IDs and sent `{ id, _destroy: true }` on save |
| `F-07` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `ffba1dc` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Scoped `LevelRadio` input IDs with `React.useId()` |
| `F-08` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `de46390` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Excluded `/auth/login` from 401 hard-redirect in `api.ts` |
| `F-09` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `20a1520` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Returned actual `system_prompt.present?` and wired `language` in `AssessmentEditPage` |
| `F-10` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `82677ba` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Added safe `ALLOWED_ORIGINS` default in `cors.rb` and excluded `id=0` from login fallback |
| `F-11` | [46643901079](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46643901079) | `ccec5f5` | [46656990087](https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46656990087) | Fixed `skillTaxonomiesApi.get` response key to `skill` and added `L` prefix on `FitGapReportPage` |

## 6. Gate Demonstration PRs

1. **PR-BLOCKED (`#1`):** https://github.com/HaryKurniawan/harykurniawan-quality-net/pull/1
   - Branch: `demo/pr-blocked-missing-dor`
   - Change: Small UI accessibility tweak (`aria-label`) in `web/src/pages/assessments/AssessmentListPage.tsx` with **no linked spec** and **no test file**.
   - Result: `DoR / DoD Gate` went **RED** (`FAILURE`) while code checks passed, proving the gate independently blocks unready PRs: https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46657505218/job/142677816343. Left open as evidence.

2. **PR-PASSING (`#2`):** https://github.com/HaryKurniawan/harykurniawan-quality-net/pull/2
   - Branch: `demo/pr-passing-vacancy-hint` (merged to `main` at `557b509`)
   - Change: Linked spec [`docs/specs/vacancy-empty-hint.md`](../docs/specs/vacancy-empty-hint.md) with Given/When/Then AC & Design Plan + `VacancyListPage.tsx` update + `web/src/__tests__/vacancy-list.test.tsx`.
   - Result: All 4 CI jobs (`DoR / DoD Gate`, `Hygiene & Dependency Audit`, `Web Tests & Build`, `API RSpec Suite`) went **GREEN**: https://github.com/HaryKurniawan/harykurniawan-quality-net/actions/runs/46657748222.
