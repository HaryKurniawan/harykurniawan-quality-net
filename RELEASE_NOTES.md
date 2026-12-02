# Release Notes — v1.0.2

## What `v1.0.2` Delivers
- **Multi-tenant API & Web Platform (`api/`, `web/`):**
  - Enforced tenant isolation across `Portfolio`, `PortfolioSkill`, and `FitGapReport` endpoints (`F-02`), plus fail-closed tenant resolution (`F-03`).
  - Aligned local API (`3001`) and Web (`5173`) configuration and candidate `invite_url` generation (`F-01`).
  - Fixed API ↔ Web contract seams: `FitGap::Engine` + `ComparisonTable` `required_level` and `is_override` (`F-04`), `SkillPicker` string `skill_id` preservation (`F-05`), nested `_destroy: true` on skill removal (`F-06`), `LevelRadio` unique DOM IDs (`F-07`), `/auth/login` 401 handling (`F-08`), honest `system_prompt_generated` status + edit `language` field (`F-09`), safe `ALLOWED_ORIGINS` default (`F-10`), and taxonomy/level formatting (`F-11`).
- **Quality Net & Governance:**
  - Enforced PR Definition of Ready/Done gate (`dor-gate` in `.github/workflows/ci.yml` + `docs/specs/_TEMPLATE.md`).
  - Automated RSpec suite (PostgreSQL 16 + Redis 7), Vitest regression suite, TypeScript + Vite build check, confidentiality/secrets hygiene check, and `npm audit --audit-level=high`.
  - Tag-triggered release gate (`.github/workflows/release-gate.yml`) publishing `release-status.json` and `release-gate` commit status.

## Known Issues & Accepted Risks
- **`F-13` (P2 `ENVIRONMENT / TOOLING` — Accepted Risk, Owner: `Hary Kurniawan, Quality & Release Owner`):** Native Windows local execution of `api/` is unsupported because `api/config/puma.rb` uses process forking (`workers`) and local Windows hosts may lack Ruby 3.3.2 / Redis. Mitigation: run `api/` via Linux/WSL/Docker and verify every commit in Linux CI (`ubuntu-24.04`).
- **`OOS-01` (P1 Staging Accepted Risk / Prod Blocked, Owner: `Hary Kurniawan + Assigned Tech Lead [Role Placeholder]`):** Live Google Gemini Live/REST audio streaming and browser `AudioWorklet` microphone capture are stubbed in headless CI; a live staging smoke test with real credentials is required before production go-live.
- **Dependency Audit Scope:** `npm audit --audit-level=high` runs on `web/`; Ruby `bundler-audit` for `api/Gemfile.lock` is not yet wired into CI.
