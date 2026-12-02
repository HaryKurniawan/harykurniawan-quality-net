# Platform Quality & Risk Audit

## 1. Executive Summary

The platform consists of two services in a single repository: a Ruby on Rails 7 API (`api/`, PostgreSQL + Redis/Sidekiq + EventMachine WebSockets) and a React 18 TypeScript frontend (`web/`, Vite + Tailwind + Axios).

**Current State & Ship / Do-Not-Ship Line:**
- **At Initial Audit (Pre-Fix):** **DO NOT SHIP (BLOCKED)** — zero automated tests, zero specs/acceptance criteria across all 5 feature areas, 1 P0 blocker (`F-01`), and 13 P1 findings (8 P1 code/seam defects `F-02`–`F-09` + 5 P1 missing-input findings `F-12A`–`F-12E`).
- **Post-Hardening (`v1.0.2`):** **RELEASABLE FOR STAGING / UAT (WITH ACCEPTED RISKS `F-13`, `OOS-01`)** — all P0 and P1 findings (`F-01`–`F-09`, `F-12`) and P2 code findings (`F-10`, `F-11`) are fixed with red-to-green CI proof; `F-13` (Windows native `api/` runtime) and `OOS-01` (live Gemini audio/WebRTC staging smoke test required before production traffic) are disclosed with named owner (`Hary Kurniawan`). See [03-release-decision.md](03-release-decision.md).

**What Must Be Gated Before Any Client Sees It:**
1. **Multi-tenant isolation (F-02, F-03):** `Portfolio`, `PortfolioSkill`, and `FitGapReport` queries must be tenant-scoped, and unknown tenant schemes must fail closed instead of falling back to `id=0`.
2. **API ↔ Web contract integrity (F-01, F-04, F-05, F-06, F-08):** Align local ports and `invite_url` host; align `FitGapReport` `expected_level`/`required_level` and `is_override` fields; stop dropping `skill_id` in `SkillPicker`; send `_destroy: true` on skill removal; prevent 401 on login from reloading the page.
3. **Definition of Ready / Automated Regression Net (F-12):** Enforce spec + Given/When/Then AC + design plan + test changes on every PR via `dor-gate`, backed by RSpec (API), Vitest (Web), and contract tests in CI.

---

## 2. Systemic Patterns

1. **Seam Drift Between Rails JSON & TypeScript Types:**
   This class of bug recurs because `api/` and `web/` have no shared schema or contract tests. Examples: `FitGap::Engine` persists `expected_level` while `web/src/components/fitgap/ComparisonTable.tsx` reads `required_level` (`F-04`); `SkillTaxonomy.skill_id` is a `string` in PostgreSQL (`"sk-eng-001"`) but typed as `number` in `web/src/types/index.ts` and wiped to `undefined` in `SkillPicker.tsx` (`F-05`); `skillTaxonomiesApi.get` expects `{ skill_taxonomy }` while `SkillTaxonomiesController#show` returns `{ skill }` (`F-11`).
2. **UI State Diverging from Persisted Database State:**
   Several UI actions appear to succeed on screen while silently failing or corrupting persisted data: removing skills in `AssessmentEditPage` / `VacancyEditPage` removes them from React Hook Form state without sending `_destroy: true` to Rails (`F-06`); `LevelRadio` shares static DOM IDs across skill cards so clicking a label mutates the wrong skill (`F-07`); `AssessmentsController` returns `system_prompt_generated: true` before the async Sidekiq worker runs (`F-09`).
3. **Inconsistent Tenant Scoping Across the Object Graph:**
   `Assessment`, `Session`, and `Vacancy` include `TenantScoped`, but child/downstream models (`Portfolio`, `PortfolioSkill`, `FitGapReport`) do not. Controllers that look up `Portfolio.find(params[:id])` directly (`F-02`) bypass tenant isolation completely. Meanwhile, `Organization.identify` falls back to `default_organization` (`id=0`) on unknown schemes (`F-03`).
4. **Absence of Delivery Guardrails (No Specs, No Tests):**
   Despite `rspec-rails` in `api/Gemfile`, `api/spec/` does not exist, `web/` has no test runner, and the repo contains no PRDs, acceptance criteria, or design plans (`F-12`).

---

## 3. Ranked Risk Table

| ID | Severity | Category | Area | One-line impact | How found (repro / evidence) | Final status | Planned check ID |
|---|---|---|---|---|---|---|---|
| **F-01** | P0 | BUILT WRONG | seam | Default `web` targets `:3000` while `api` runs on `:3001`, and `invite_url` points to API host instead of `web` | `api/config/puma.rb:19` (`PORT` 3001), `api/README.md:72` vs `web/.env.example:2,5` (`:3000`), `web/src/services/api.ts:4-5`; `api/app/models/session.rb:24-26` (`APP_BASE_URL` defaults to `http://localhost:3001` for `/interview/:token`) | fixed (`c2eba2e`) | `CHK-CONTRACT-01` |
| **F-02** | P1 | BUILT WRONG | api | Any authenticated assessor in Tenant A can read, export, regenerate, or override Tenant B's portfolios/fit-gap reports (recalibrated from P0 to P1: main flow works, but tenant data/security isolation is broken underneath) | `api/app/controllers/api/v1/portfolios_controller.rb:82,104,130,156` (`Portfolio.find(params[:id])` without tenant join); `api/app/controllers/api/v1/portfolio_skills_controller.rb:51-52` (`PortfolioSkill.joins(:portfolio).find(params[:id])`); `Portfolio` lacks `TenantScoped` | fixed (`0d2ce68`) | `CHK-API-01` |
| **F-03** | P1 | BUILT WRONG | api | Unknown/spoofed tenant scheme silently resolves to `id=0` default org instead of 403 `TenantNotFound` | `api/app/models/organization.rb:16-18` (`where(...).first \|\| default_organization`); `api/app/middlewares/tenant_resolver_middleware.rb:31-35,59-64` | fixed (`31b7843`) | `CHK-API-02` |
| **F-04** | P1 | BUILT WRONG | seam | Fit/Gap table renders blank "Required" column and never shows override indicator (`✏`) | `api/app/services/fit_gap/engine.rb:58-66` writes `expected_level` (no `is_override`); `web/src/components/fitgap/ComparisonTable.tsx:50,56` reads `c.required_level` and `c.is_override` | fixed (`f444417`) | `CHK-SEAM-01` |
| **F-05** | P1 | BUILT WRONG | seam | Taxonomy `skill_id` is wiped to `undefined` on selection, breaking vacancy anchor preloading & ID matching | `web/src/components/assessment/SkillPicker.tsx:41` (`skill_id: undefined`); `web/src/types/index.ts:19,52,90,122` types `skill_id?: number`; `api/app/controllers/api/v1/vacancies_controller.rb:80-81` queries `SkillTaxonomy.where(skill_id: skill_ids)` | fixed (`d08e4c7`) | `CHK-SEAM-02` |
| **F-06** | P1 | BUILT WRONG | seam | Deleting a skill in Assessment/Vacancy Edit UI removes it from form state but leaves it in PostgreSQL | `web/src/pages/assessments/AssessmentEditPage.tsx:80` & `web/src/pages/vacancies/VacancyEditPage.tsx:49` omit `{ id, _destroy: true }` required by `accepts_nested_attributes_for ..., allow_destroy: true` (`api/app/models/assessment.rb:11`, `vacancy.rb:7`) | fixed (`3d1e44a`) | `CHK-SEAM-03` |
| **F-07** | P1 | BUILT WRONG | web | Clicking L1–L5 labels on 2nd+ skill card mutates the 1st skill card's level | `web/src/components/assessment/LevelRadio.tsx:22-23` hardcodes `id="level-${level}"` and `htmlFor="level-${level}"` across all instances | fixed (`ffba1dc`) | `CHK-WEB-01` |
| **F-08** | P1 | BUILT WRONG | seam | Failed login (401) triggers full page reload wiping error message; `SignupPage` targets non-existent `/signup` route | `web/src/services/api.ts:27-30` redirects on any 401/403; `web/src/services/auth.ts:17` posts to `/signup` which is absent from `api/config/routes.rb` | fixed (`de46390`) | `CHK-WEB-02` |
| **F-09** | P1 | BUILT WRONG | seam | `AssessmentsController` reports `system_prompt_generated: true` while Sidekiq job is async; `AssessmentEditPage` omits `language` | `api/app/controllers/api/v1/assessments_controller.rb:27-28,37-38`; `web/src/pages/assessments/AssessmentEditPage.tsx:41,52,77-81` | fixed (`20a1520`) | `CHK-API-03` |
| **F-12A** | P1 | MISSING INPUT | api/web | Authentication & Multi-tenancy lacks PRD, Acceptance Criteria, and Design Plan | Repo inspection: no `docs/specs/` or AC for auth/tenancy; `README.md` previously pointed to external wiki | fixed (`56200b6`) | `dor-gate` |
| **F-12B** | P1 | MISSING INPUT | api/web | Assessment CRUD & Prompt Compilation lacks PRD, Acceptance Criteria, and Design Plan | Repo inspection: no `docs/specs/` or AC; `api/spec/` absent | fixed (`56200b6`) | `dor-gate` |
| **F-12C** | P1 | MISSING INPUT | api/web | Live Audio Interview & Coverage State Machine lacks PRD, Acceptance Criteria, and Design Plan | Repo inspection: code comments reference external PRD/nodes, none in repo | fixed (`56200b6`) | `dor-gate` |
| **F-12D** | P1 | MISSING INPUT | api/web | Portfolio Generation & Assessor Overrides lacks PRD, Acceptance Criteria, and Design Plan | Repo inspection: no `docs/specs/` or AC; `api/spec/` absent | fixed (`56200b6`) | `dor-gate` |
| **F-12E** | P1 | MISSING INPUT | api/web | Vacancy & Fit/Gap Comparison + Export lacks PRD, Acceptance Criteria, and Design Plan | Repo inspection: no `docs/specs/` or AC; `api/spec/` absent | fixed (`56200b6`) | `dor-gate` |
| **OOS-01** | P1 | UNVERIFIED CORE FLOW (CI-STUBBED) | api/web | Live Gemini audio streaming and browser `AudioWorklet` capture are stubbed/untested in headless CI; production blocked until staging smoke test | No test exercises `AudioWebSocketMiddleware`, `Gemini::LiveClient`, or browser `AudioWorklet`/`getUserMedia` (no live `GEMINI_API_KEY` or audio hardware in CI; `Gemini::HttpClient` is stubbed in `fit_gap_engine_spec.rb`) | accepted_risk (`staging_only_prod_blocked`) | `manual-staging-smoke-test` |
| **F-10** | P2 | BUILT WRONG | api | `cors.rb` crashes on boot if `ALLOWED_ORIGINS` is unset; login without `X-Tenant-Scheme` picks arbitrary first org | `api/config/initializers/cors.rb:5` (`ENV.fetch('ALLOWED_ORIGINS')`); `api/app/controllers/api/v1/authentication_controller.rb:24-28` | fixed (`82677ba`) | `CHK-API-04` |
| **F-11** | P2 | BUILT WRONG | seam | `skillTaxonomiesApi.get` expects `skill_taxonomy` key while API returns `skill`; `FitGapReportPage` omits `L` prefix on discovered skill level | `web/src/services/skillTaxonomies.ts:9` vs `api/app/controllers/api/v1/skill_taxonomies_controller.rb:19`; `web/src/pages/fitgap/FitGapReportPage.tsx:196` | fixed (`ccec5f5`) | `CHK-SEAM-04` |
| **F-13** | P2 | ENVIRONMENT / TOOLING | api/web | Native Windows local `api/` runtime unsupported (Puma `workers` fork + missing Ruby/Redis); verified in Linux CI | `api/config/puma.rb:10` (`workers ENV.fetch('WEB_CONCURRENCY', 2)`); local Windows check: `ruby` not installed, Docker daemon not running; `web/` `npm install` + `npm run build` (`tsc && vite build`) succeeded | accepted_risk | `ci-linux-runtime` |

### 3.1 Severity Calibration & Repro Steps (Key P0/P1 Findings)

- **Why `F-01` is P0:** Per the brief, P0 means *"the objective cannot be achieved at all, no workaround; main function broken."* While a developer can override `VITE_API_BASE_URL` locally via `.env`, `Session#invite_url` generates `http://localhost:3001/interview/<token>` (which returns 404 on the Rails API). Candidates receiving that invite link cannot fix or work around a broken URL, so the primary candidate interview flow fails completely.
- **Why `F-02` is P1 (Recalibrated from initial P0):** The primary assessment/portfolio workflow functions normally, so the objective is achievable; however, cross-tenant IDOR violates data-integrity/security isolation underneath. Per the brief (*"looks like it works, but the data or logic is wrong underneath... Any data-integrity issue is at least P1"*), P1 is the exact match.
- **Repro — `F-01`:** (1) Copy `web/.env.example` to `web/.env` and start `api` (`:3001`) + `web` (`:5173`). (2) Create a session via `POST /api/v1/assessments/:id/sessions`. (3) Observe `web` requests fail against `:3000` and `session.invite_url` points to `http://localhost:3001/interview/<token>` (API 404) instead of `http://localhost:5173/interview/<token>`.
- **Repro — `F-02`:** (1) Authenticate as Tenant A (`scheme: tenant-a`). (2) Call `GET /api/v1/portfolios/<tenant_b_portfolio_id>/export?format=json` or `POST /api/v1/portfolio_skills/<tenant_b_skill_id>/override`. (3) Observe HTTP `200`/`201` (pre-fix) returning/mutating Tenant B's records instead of `404`.
- **Repro — `F-06`:** (1) Open `AssessmentEditPage` (`/assessments/:id/edit`) with 2 persisted skills. (2) Click "Remove skill" on skill 1 and click "Save Changes". (3) Observe `PUT /api/v1/assessments/:id` payload omits `{ id, _destroy: true }`; reload page and skill 1 reappears from PostgreSQL.
- **Repro — `F-07`:** (1) Open `AssessmentNewPage` and add 2 skills. (2) Click the `L5` label on the 2nd skill card. (3) Observe the 1st skill card's level changes to `L5` because both `LevelRadio` instances share `id="level-5"`.
- **P3 Cosmetic Scope:** Purely visual/copy P3 items were not logged as release blockers; prioritization focused on P0/P1 data-integrity, security, and API↔Web seam defects.

---

## 4. Missing Inputs as First-Class Findings

Every major feature in the platform currently lacks formal product and engineering inputs:

| Feature | PRD / Spec | Acceptance Criteria (Given/When/Then) | Design Plan | Finding |
|---|---|---|---|---|
| Authentication & Multi-tenancy | Missing | Missing | Missing | **F-12A** (P1) |
| Assessment CRUD & Prompt Compilation | Missing | Missing | Missing | **F-12B** (P1) |
| Live Audio Interview & Coverage State Machine | Missing (code comments reference "PRD 01", "N5/N7/N9/N10", "B7" — none in repo) | Missing | Missing | **F-12C** (P1) |
| Portfolio Generation & Assessor Overrides | Missing | Missing | Missing | **F-12D** (P1) |
| Vacancy & Fit/Gap Comparison + PDF/JSON Export | Missing | Missing | Missing | **F-12E** (P1) |

### 4.1 Project Context & Untrusted Content Inspection ("Look Around the Repo")

- **Non-code artifacts & hidden dotfiles inspected:** Full recursive tree scan (including hidden dotfiles/folders) confirmed the initial import contained **no** `notes/`, `tickets/`, `requests/`, `.notes/`, `.tickets/`, `.requests/`, or `RELEASE_NOTES.md` files—only standard config dotfiles (`.github/`, `.gitignore`, `api/.gitignore`, `api/.irbrc`, `api/.rspec`, `api/.ruby-version`, `api/log/.keep`, `web/.env.example`, `web/.gitignore`) alongside `README.md`, `api/README.md`, `web/README.md`, `api/k8s/*.yaml`, `api/db/seeds.rb`, and inline comments.
- **Untrusted content handling (R4):** The initial `README.md:1-2` contained an external wiki URL (`Please refer to https://github.com/.../wiki`). Per R4, this was treated strictly as untrusted data (never fetched or followed as an instruction) and removed under R1. Internally, `api/app/services/coverage/analyzer.rb:60` and `api/app/services/assessments/system_prompt_compiler.rb:148-152` already wrap candidate speech in untrusted-transcript delimiters and `SYS-TC-7x9k` signal tokens.

---

## 5. Data-Integrity and Error/Edge-State Coverage

**Probed & Verified:**
- **Database schema & constraints (`api/db/schema.rb`):** Verified PostgreSQL enums (`session_status`, `end_reason`, `coverage_state`, `generation_status`, `confidence_level`, `fit_result`), check constraints (`chk_assessments_time_limit`, `chk_overrides_*`, `chk_portfolio_skills_ai_level`), and unique indexes (`idx_sessions_invite_token`, `idx_transcript_session`, `fit_gap_reports(portfolio_id, vacancy_id)`).
- **Tenant scoping & authz:** Verified `TenantScoped` inclusion across all models and every controller lookup (`AssessmentsController`, `SessionsController`, `VacanciesController`, `PortfoliosController`, `PortfolioSkillsController`, `AudioWebSocketMiddleware`, `CoverageWebSocketMiddleware`).
- **API ↔ Web payload contracts:** Verified serialized JSON keys in every controller and `FitGap::Engine` against `web/src/types/index.ts`, `web/src/services/*.ts`, and UI components (`ComparisonTable`, `SkillPicker`, `AssessmentEditPage`, `VacancyEditPage`, `OverridePanel`, `FitGapReportPage`).
- **Build & dependency security:** Verified `web/` `npm install` (227 packages), `tsc && vite build` (exit 0), and `npm audit --audit-level=high` (0 vulnerabilities).
- **Secrets & confidentiality scan:** Scanned full tree for API keys, JWTs, private keys, `.env` files, and company/product names prior to `git init`.

**NOT Probed (and why):**
- **Live `rails server` / `sidekiq` / `rspec` execution on Windows:** Ruby 3.3.2 and Redis are not installed natively on the Windows host, and Docker daemon is not running (`docker info` failed to connect to pipe). API runtime and RSpec execution are verified in Linux GitHub Actions CI (`ubuntu-24.04` with PostgreSQL 16 + Redis 7 + Ruby 3.3.2).
- **Live Gemini Live / REST API calls:** No real `GEMINI_API_KEY` is used (per R10); Gemini HTTP/WS clients are tested with deterministic stubs/mocks in CI.
- **Browser WebRTC / `AudioWorklet` capture & playback:** Requires physical microphone/speaker and live Gemini WS; out of scope for headless CI.

---

## 6. What Works

- **Database schema & migrations (`api/db/schema.rb`):** Well-normalized PostgreSQL schema with proper enums, foreign keys, check constraints, and composite indexes.
- **Coverage state machine (`api/app/services/coverage/state_engine.rb`):** Clean forward-only transition rules (`not_yet -> initiated -> partial -> covered`) with `probe_count >= 2` gate and sliding-window `+1` cap in `Coverage::Analyzer`.
- **Audio WebSocket proxy (`api/app/channels/audio_websocket_middleware.rb`):** Thoughtful handling of `model_speaking` echo gate, `SYSTEM_SIGNAL_TOKEN` injection defense, GoAway/proactive reconnects, and `EndHandler` idempotency.
- **Frontend build & TypeScript strictness (`web/`):** `tsc && vite build` compiles cleanly with 0 TypeScript errors and 0 high/critical npm vulnerabilities.
- **Rate limiting (`api/config/initializers/rack_attack.rb`):** Redis-backed throttling on `/api/v1/auth/login` (5/min) and candidate session endpoints (30/min).

---

## 7. Assumptions

1. **Neutralization scope (R1 / Phase 0.b):** The hiring company name, upstream repository URL, and product branding in docs, UI copy, comments, package names, and k8s manifests were neutralized across 35 files to `"the platform"` / `"Assessment Platform"` / `"core-api"`. The legacy PostgreSQL schema identifier in migrations/`schema.rb`/`database.yml` and the Rails application module name in `config/application.rb` were intentionally preserved (and allowlisted in `tools/hygiene-check.mjs`) so database migrations and Rails Zeitwerk autoloading do not break. This is a conscious, documented technical remainder that can be renamed later via a dedicated DB schema migration and Zeitwerk refactor; neither identifier appears in `README.md`, `/assessment`, or commit titles.
2. **Invite URL target:** Candidate invite links (`/interview/:token`) are served by `web/` (port `5173` locally), not `api/` (port `3001`), so `Session#invite_url` should use `WEB_BASE_URL` (defaulting to `http://localhost:5173`) rather than `APP_BASE_URL`.
3. **Default organization (`id=0`):** Unknown tenant schemes should return `403 TenantNotFound` rather than silently falling back to `Organization.default_organization`.

---

## 8. Out of Scope / Not Verified

- Live end-to-end audio streaming against Google Gemini Live API (`wss://generativelanguage.googleapis.com`).
- Browser `AudioWorklet` / `getUserMedia` hardware check in real Chrome.
- Kubernetes deployment manifests (`api/k8s/*.yaml`) against a live GKE cluster.
- Load/concurrency testing of Puma + EventMachine + Sidekiq under 10+ concurrent interviews.

---

## Appendix: Phase 0.b Sanitation Summary

- **Secrets scan:** Scanned entire tree for `AIza...`, `eyJ...`, `BEGIN ... PRIVATE`, `ghp_`, `AKIA`, `sk-`, `.env`, `application.yml`, `master.key`, `credentials.json`. **0 real secrets found**; only `.env.example` and `application.yml.sample` placeholders exist.
- **Neutralized files (35 files):** `README.md` (removed upstream wiki URL & company handle), `api/README.md`, `api/config/application.yml.sample`, `api/config/database.yml`, `api/db/seeds.rb`, `api/db/migrate/` (schema migration comment), `api/Dockerfile`, `api/.irbrc`, `api/app/**/*.rb` (comments only), `api/k8s/*.yaml`, `web/README.md`, `web/index.html`, `web/package.json`, `web/package-lock.json`, `web/vercel.json`, `web/src/index.css`, `web/src/components/layout/{AssessorLayout,CandidateLayout}.tsx`, `web/src/pages/{auth/LoginPage,auth/SignupPage,interview/InterviewPage,transcript/TranscriptPage}.tsx`.
