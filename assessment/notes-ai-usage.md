# Notes on AI Usage, Self-Corrections & Verification

This log records where initial assumptions or attempts during the case study were wrong, incomplete, or required empirical verification and correction:

1. **GitHub Actions Runner Image for Ruby 3.3.2 (`ci.yml`):**
   - *Initial attempt:* Used `runs-on: ubuntu-latest` in `api-test`, which resolved to `ubuntu-26.04` where `ruby-builder` did not have a prebuilt `3.3.2` binary (`Unavailable version 3.3.2 for ruby on ubuntu-26.04`).
   - *Correction:* Pinned `api-test` to `runs-on: ubuntu-24.04`, matching `api/.ruby-version` (`3.3.2`) and `api/Gemfile` without loosening the Ruby version pin.

2. **Rails 7 `FrozenError` on `autoload_paths` under `CI=true` (`api/config/environments/test.rb`):**
   - *Initial attempt:* Expected `bundle exec rspec` to boot cleanly in CI. Instead, `config.eager_load = ENV["CI"].present?` in `test.rb` caused `FrozenError: can't modify frozen Array` inside `Rails::Engine` during RSpec boot.
   - *Correction:* Inspected the CI stack trace and set `config.eager_load = false` in `test.rb`, then re-ran CI to confirm RSpec executed all 8 examples and failed strictly on the real `F-01`..`F-10` defects.

3. **Radix UI `ResizeObserver` in Vitest `jsdom` (`web/src/__tests__/setup.ts`):**
   - *Initial attempt:* Ran `AssessmentEditPage` in `jsdom` without polyfilling `ResizeObserver`, causing `@radix-ui/react-use-size` to throw an unhandled `ReferenceError`.
   - *Correction:* Added a minimal `ResizeObserver` mock in `setup.ts` and re-ran `npm test` to confirm `F-06` failed strictly on the missing `_destroy: true` payload.

4. **Browser `tsc` vs Node-based Seam Tests (`web/tsconfig.json`):**
   - *Initial attempt:* `findings-regression.test.tsx` imported `node:fs` and `node:path` to verify `.env.example` and `puma.rb` port contracts. Running `tsc && vite build` failed because `web/tsconfig.json` has only `vite/client` types, not `@types/node`.
   - *Correction:* Excluded `src/__tests__` from `web/tsconfig.json` so `tsc` continues to typecheck browser production code strictly while Vitest runs the test suite.

5. **Duplicate Edit Caught During `AssessmentEditPage.tsx` Patch (`F-09`):**
   - *Initial attempt:* Used `<Separator />` as the edit target in `AssessmentEditPage.tsx`, which matched twice and inserted two language `<Select>` blocks.
   - *Correction:* Observed the tool output (`Made 2 replacements`), inspected lines 140–210, and removed the duplicate block before committing.

6. **Severity Calibration of `F-02` (Cross-Tenant IDOR) from P0 to P1:**
   - *Initial attempt:* Ranked `F-02` as P0 alongside `F-01` because cross-tenant IDOR is a critical security issue.
   - *Correction:* Re-checked against the brief's strict top-down severity rule (*P0 = "objective cannot be achieved at all, no workaround; main function broken"*; *P1 = "looks like it works, but data/logic is wrong underneath... Any data-integrity issue is at least P1"*). Since the main workflow succeeds while tenant isolation is broken underneath, `F-02` was recalibrated to P1, and `F-13` was recategorized from `BUILT WRONG` to `ENVIRONMENT / TOOLING`.
