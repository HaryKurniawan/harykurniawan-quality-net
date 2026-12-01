# Feature Spec: Vacancy Empty-State Guidance

## Spec / PRD
- **Problem statement:** When a tenant has zero vacancies, `VacancyListPage` displays only "No vacancies yet." without explaining why vacancies matter (used for Fit/Gap comparison against candidate portfolios).
- **Scope:** Add a concise guidance sentence to the empty state of `VacancyListPage` and a corresponding regression test.

## Acceptance Criteria
- **Given** an authenticated assessor with zero vacancies returned by `vacanciesApi.list()`
- **When** `VacancyListPage` finishes loading
- **Then** the empty state renders both "No vacancies yet." and guidance explaining vacancies are used for Fit/Gap comparisons.

## Design Plan
- **API / DB changes:** None.
- **Web changes:** Update empty state copy in `web/src/pages/vacancies/VacancyListPage.tsx`.
- **Verification:** Add `web/src/__tests__/vacancy-list.test.tsx` mocking `vacanciesApi.list()` to return `[]`.
