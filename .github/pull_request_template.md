## Definition of Ready / Done (DoR/DoD)

> **All items below are enforced by `dor-gate` in CI.** Docs-only and root CI-config-only PRs are automatically exempted from the test-file requirement.

### 1. Linked Spec & Acceptance Criteria
- [ ] Linked spec file: `docs/specs/<feature>.md` (must exist and contain `Spec / PRD`, `Acceptance Criteria` in Given/When/Then, and `Design Plan`)

### 2. Design Plan
<!-- Summarize the architecture / approach or confirm it is in the linked spec file -->
<replace-with-design-plan>

### 3. Tests & Verification
- [ ] Automated tests added or updated (`api/spec/**`, `web/src/__tests__/**`, or `tools/*.test.*`)
- [ ] Local quality net passed (`node tools/run-quality-net.mjs`)

### 4. Risk & Rollback
- **Severity touched:** `<P0 | P1 | P2 | P3>`
- **Risk / Rollback note:** `<describe blast radius and how to revert safely>`
