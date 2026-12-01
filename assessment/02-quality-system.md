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
| `dor-gate` (`tools/dor-gate.mjs`) | Ensures every code PR links a real `docs/specs/<feature>.md` with `Spec / PRD`, Given/When/Then `Acceptance Criteria`, `Design Plan`, Risk/Rollback note, and at least one test file change. | Docs-only/assessment/CI-config-only PRs (`assessment/**`, `docs/**`, `.github/**`, `*.md`) are explicitly exempted. Does not judge prose quality beyond structure/placeholder checks. |
| `dor-gate.test.mjs` | Verifies the gate itself rejects missing spec/tests and accepts valid/exempt PRs. | GitHub API / live PR event payload parsing (covered by PR demo in Phase 4). |
| `hygiene-and-audit` | Blocks accidental commits of `.env`/credential files, API keys/tokens, company/upstream names, and high/critical npm CVEs. | Ruby `bundler-audit` (not included in initial net); historical commits are verified separately. |
| `web-test-and-build` (Vitest + `tsc` + `vite build`) | Protects TypeScript compilation, bundle integrity, and `F-01`, `F-04`, `F-05`, `F-06`, `F-07`, `F-08`, `F-11` UI/seam contracts. | Real browser WebRTC/`AudioWorklet` capture, CSS layout regressions, live WebSocket streaming. |
| `api-test` (RSpec + PG16 + Redis7) | Protects multi-tenant isolation (`F-02`), fail-closed tenant resolution (`F-03`), invite URL contract (`F-01`), async prompt status (`F-09`), `FitGap::Engine` persistence (`F-04`), `Coverage::StateEngine` probe gate, and `Sessions::EndHandler` DB state. | Live Google Gemini Live/REST API calls (stubbed deterministically), Sidekiq worker concurrency under load, Kubernetes manifests. |

---

## 3. How to Add a New Spec or Check
1. Copy `docs/specs/_TEMPLATE.md` to `docs/specs/<feature>.md` and fill out `Spec / PRD`, `Acceptance Criteria` (Given/When/Then), and `Design Plan`.
2. Add an API spec in `api/spec/` or a Web/seam test in `web/src/__tests__/` tagged with the finding or feature ID.
3. Reference `docs/specs/<feature>.md` in the PR description using `.github/pull_request_template.md`.

---

## 4. Assumptions
- `api/` tests require PostgreSQL 16 (`pgcrypto` + `plpgsql` + `ai_interview` schema) and Redis 7, provided as service containers in GitHub Actions.
- `Gemini::HttpClient` is stubbed in unit/service tests (`R10` — no live external credentials).

---

## 5. Red-to-Green Proof
*(To be completed after Phase 2.C RED run and Phase 3 GREEN fixes.)*

## 6. Gate Demonstration PRs
*(To be completed in Phase 4.)*
