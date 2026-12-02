# The Platform

A two-service application used for the Product Engineer case study. It is provided as a single repository so the whole thing clones, runs, and releases as one unit.

```
.
├── api/    # Backend service (Ruby on Rails, PostgreSQL, Redis/Sidekiq)
└── web/    # Frontend web app (React 18 + TypeScript, Vite, Tailwind)
```

The two services run together: the web app talks to the API over REST and WebSocket.

## Running it locally

Each service has its own setup guide. Run the API first, then the web app pointed at it.

1. **API** — see [`api/README.md`](api/README.md). Rails app; needs Ruby (see `api/.ruby-version`), PostgreSQL, and Redis. It serves on `http://localhost:3001`.
2. **Web** — see [`web/README.md`](web/README.md). Vite app; `npm install`, copy `.env.example` to `.env`, point `VITE_API_BASE_URL` at the API, then `npm run dev`. It serves on `http://localhost:5173`.

## Notes for the case study

- This is the codebase you assess, harden, and release. Treat it as a version about to ship to a client.
- Work in the `/assessment` folder at the repo root for your written deliverables; code changes go in `api/` or `web/`.
- See the case-study brief you were given for what to produce and how it is evaluated.

## Quality Net (One-Command Local Run)

```bash
node tools/run-quality-net.mjs
```

---

## Ringkasan File yang Dibuat & Diubah (Log Perubahan, Alasan, dan Hasil)

### A. Dokumen Audit, Perencanaan, & Rilis
| File | Status | Alasan & Mengapa Diubah/Dibuat | Hasil yang Dihasilkan |
|---|---|---|---|
| `assessment/PLAN.md` | Dibuat | Menyusun rencana eksekusi bertahap (Phase 0–6) sebelum implementasi. | Roadmap terstruktur untuk audit, quality gate, perbaikan, PR demo, dan rilis. |
| `assessment/01-audit.md` | Dibuat & Diperbarui | Mendokumentasikan temuan audit menyeluruh (`F-01` s/d `F-13`) dengan bukti `file:line`, severity P0–P3, dan status akhir. | Laporan audit lengkap yang melacak seluruh temuan dari `open` hingga `fixed` / `accepted_risk`. |
| `assessment/findings.json` | Dibuat & Diperbarui | Menyimpan daftar temuan dalam format machine-readable agar CI release gate bisa menghitung jumlah P0/P1 yang masih terbuka secara otomatis. | Sumber data terstruktur bagi `release-gate.yml` untuk menentukan status `RELEASABLE` vs `BLOCKED`. |
| `assessment/02-quality-system.md` | Dibuat & Diperbarui | Menjelaskan cakupan proteksi tiap check, batasan yang sengaja tidak dicakup, cara menjalankan net, bukti Red-to-Green CI, dan hasil 2 PR demo. | Dokumentasi sistem kualitas yang transparan dan dapat dijalankan ulang oleh engineer lain. |
| `assessment/03-release-decision.md` | Dibuat & Diperbarui | Menyatakan keputusan rilis `v1.0.2` secara jujur beserta risiko tersisa dan pemilik risiko (`owner`). | Keputusan rilis `SHIP-WITH-ACCEPTED-RISK (RELEASABLE_STAGING_ONLY)` dengan mitigasi & owner jelas (`F-13`, `OOS-01`). |
| `assessment/notes-ai-usage.md` | Dibuat | Mencatat asumsi awal yang keliru dan koreksi berbasis verifikasi empiris selama pengerjaan. | Catatan refleksi teknis untuk sesi live defense. |
| `RELEASE_NOTES.md` | Dibuat & Diperbarui | Menyatakan secara akurat apa yang dikirim di `v1.0.2` dan known issues tanpa klaim berlebihan. | Catatan rilis resmi untuk tag `v1.0.2`. |

### B. Quality Gate, CI/CD, & Tooling
| File | Status | Alasan & Mengapa Diubah/Dibuat | Hasil yang Dihasilkan |
|---|---|---|---|
| `.github/pull_request_template.md` | Dibuat | Mewajibkan setiap PR mencantumkan linked spec, design plan, bukti test, dan catatan risiko/rollback. | Template PR standar yang diparsing oleh `dor-gate`. |
| `docs/specs/_TEMPLATE.md` & `docs/specs/vacancy-empty-hint.md` | Dibuat | Mengatasi temuan `F-12` (tidak adanya PRD/AC/Design Plan) dan menyediakan contoh spec valid untuk PR #2. | Konvensi spec dengan format Given/When/Then yang terverifikasi otomatis. |
| `tools/dor-gate.mjs` & `tools/dor-gate.test.mjs` | Dibuat | Menegakkan Definition of Ready/Done di CI (memblokir PR kode tanpa spec/AC/design plan/test; mengecualikan perubahan docs-only) beserta unit test fixture blocked/passing/exempt. | Gate PR otomatis + 4 unit test `node:test` yang lolos. |
| `tools/hygiene-check.mjs` | Dibuat | Memastikan tidak ada secret, file `.env`, atau nama perusahaan/produk yang bocor ke working tree maupun git history. | Pemindaian otomatis yang menghasilkan 0 temuan kebocoran. |
| `tools/run-quality-net.mjs` | Dibuat | Menyediakan satu perintah lokal untuk menjalankan DoR tests, hygiene check, Vitest, Vite build, dan RSpec (jika Ruby tersedia). | Satu command deterministik untuk verifikasi lokal. |
| `.github/workflows/ci.yml` | Dibuat | Menjalankan `dor-gate`, `hygiene-and-audit`, `web-test-and-build`, dan `api-test` (PostgreSQL 16 + Redis 7, `ubuntu-24.04` Ruby 3.3.2). | Pipeline CI yang terbukti RED pada bug asli lalu GREEN setelah perbaikan. |
| `.github/workflows/release-gate.yml` | Dibuat | Mengikat rilis tag `v*` dengan `ci.yml` via `workflow_call`, membaca `assessment/findings.json`, dan mempublikasikan status rilis. | Status commit `release-gate`, Job Summary `RELEASABLE`/`BLOCKED`, dan artifact `release-status.json`. |

### C. Test Suite & Konfigurasi Pengujian (`api/` & `web/`)
| File | Status | Alasan & Mengapa Diubah/Dibuat | Hasil yang Dihasilkan |
|---|---|---|---|
| `api/spec/spec_helper.rb`, `rails_helper.rb`, `requests/tenant_isolation_spec.rb`, `requests/assessments_and_sessions_spec.rb`, `services/fit_gap_engine_spec.rb` | Dibuat | Sebelumnya `api/spec/` kosong. Ditambahkan untuk menangkap `F-01`, `F-02`, `F-03`, `F-04`, `F-09`, `F-10` serta invarian `StateEngine` dan `EndHandler`. | 8 RSpec examples yang menguji isolasi tenant, fail-closed tenant, DB persistence, dan kontrak API. |
| `api/config/environments/test.rb` | Diubah | `config.eager_load = ENV["CI"].present?` menyebabkan `FrozenError` pada `autoload_paths` di Rails 7 saat `CI=true`. | Diubah ke `config.eager_load = false` agar RSpec dapat boot normal di GitHub Actions. |
| `web/package.json`, `web/package-lock.json`, `web/vitest.config.ts`, `web/tsconfig.json`, `web/src/__tests__/setup.ts` | Diubah / Dibuat | Sebelumnya `web/` tidak memiliki test runner. Ditambahkan Vitest + Testing Library + `jsdom` + mock `ResizeObserver` (untuk Radix UI) serta pengecualian folder test Node-FS dari `tsconfig.json` build browser. | `npm test` berjalan deterministik tanpa mengganggu `tsc && vite build`. |
| `web/src/__tests__/findings-regression.test.tsx` & `vacancy-list.test.tsx` | Dibuat | Menangkap bug seam & UI (`F-01`, `F-04`, `F-05`, `F-06`, `F-07`, `F-08`, `F-11`) serta menguji `VacancyListPage` pada PR #2. | 8 Vitest tests yang awalnya RED lalu menjadi GREEN setelah perbaikan akar masalah. |

### D. Perbaikan Kode Produksi (`api/` & `web/`)
| File | Temuan | Alasan & Perubahan | Hasil yang Dihasilkan |
|---|---|---|---|
| `web/.env.example`, `web/src/services/api.ts`, `api/app/models/session.rb`, `api/config/application.yml.sample` | `F-01` | Port default `web` (`3000`) tidak cocok dengan Puma (`3001`), dan `invite_url` mengarah ke API (`3001`) alih-alih Web (`5173`). | `web` default ke `:3001` dan `Session#invite_url` menggunakan `WEB_BASE_URL` (`http://localhost:5173`). |
| `api/app/controllers/api/v1/portfolios_controller.rb`, `portfolio_skills_controller.rb` | `F-02` | Lookup `Portfolio.find(params[:id])` dan `PortfolioSkill.joins(:portfolio)` tidak memiliki scope tenant (IDOR lintas tenant). | Semua lookup di-scope melalui `Session.all` (`TenantScoped`); akses lintas tenant mengembalikan `404`. |
| `api/app/models/organization.rb` | `F-03` | `Organization.identify` melakukan fallback ke `default_organization` (`id=0`) saat scheme tidak dikenal. | Menghapus fallback sehingga scheme tidak valid gagal tertutup (`403 TenantNotFound`). |
| `api/app/services/fit_gap/engine.rb`, `exports/pdf_generator.rb`, `web/src/components/fitgap/ComparisonTable.tsx`, `web/src/types/index.ts` | `F-04` | Engine menyimpan `expected_level` tanpa `is_override`, sedangkan `ComparisonTable` membaca `required_level` dan `is_override`. | Field `required_level` dan `is_override` tersimpan & tampil akurat di tabel Fit/Gap dan PDF. |
| `web/src/components/assessment/SkillPicker.tsx`, `SkillCard.tsx`, `web/src/types/index.ts` | `F-05` | `SkillPicker` men-set `skill_id: undefined` dan tipe TS memakai `number` untuk string ID seperti `"sk-eng-001"`. | `skill_id` string dipertahankan saat memilih skill taksonomi. |
| `web/src/pages/assessments/AssessmentEditPage.tsx`, `vacancies/VacancyEditPage.tsx` | `F-06` | Menghapus skill di UI hanya membuang item dari array form tanpa mengirim `{ id, _destroy: true }` ke Rails. | ID skill yang dihapus dilacak dan dikirim dengan `_destroy: true` agar benar-benar terhapus di DB. |
| `web/src/components/assessment/LevelRadio.tsx` | `F-07` | ID HTML statis `level-1..5` bentrok antar skill card sehingga klik label pada skill ke-2 mengubah skill ke-1. | Menggunakan `React.useId()` untuk ID unik per instance `LevelRadio`. |
| `web/src/services/api.ts` | `F-08` | Interceptor `401/403` me-reload halaman ke `/login` bahkan saat gagal login di `/auth/login`. | Mengecualikan `/auth/login` dari hard-redirect agar pesan error login tetap tampil. |
| `api/app/controllers/api/v1/assessments_controller.rb`, `web/src/pages/assessments/AssessmentEditPage.tsx` | `F-09` | Controller mengembalikan `system_prompt_generated: true` sebelum worker Sidekiq selesai; halaman edit tidak memiliki field `language`. | Controller mengembalikan `assessment.system_prompt.present?` dan `AssessmentEditPage` mendukung `language`. |
| `api/config/initializers/cors.rb`, `api/app/controllers/api/v1/authentication_controller.rb` | `F-10` | `ENV.fetch('ALLOWED_ORIGINS')` crash saat env kosong; login fallback `LIMIT 1` bisa memilih org `id=0`. | Menambahkan default aman `http://localhost:5173` dan mengecualikan `id = 0` di query fallback. |
| `web/src/services/skillTaxonomies.ts`, `web/src/pages/fitgap/FitGapReportPage.tsx` | `F-11` | `skillTaxonomiesApi.get` mengharapkan key `skill_taxonomy` padahal API mengirim `skill`; discovered skill tampil tanpa prefix `L`. | Menyelaraskan tipe response ke `{ skill: SkillTaxonomy }` dan memformat level dengan `LEVEL_LABELS`. |
| `web/src/pages/vacancies/VacancyListPage.tsx` | PR #2 | Menambahkan petunjuk Fit/Gap pada empty state sesuai spec `docs/specs/vacancy-empty-hint.md`. | Empty state lebih informatif dan lolos seluruh gate CI. |
| Seluruh file sanitasi Phase 0.b (35 file) | R1/R5 | Menghapus URL repo upstream, nama perusahaan/produk, dan memastikan 0 secret sebelum `git init`. | Repository bersih dari nama klien/perusahaan/produk dan 0 secret di working tree maupun git history. |
