import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VacancyListPage from "@/pages/vacancies/VacancyListPage";
import { vacanciesApi } from "@/services/vacancies";

describe("VacancyListPage", () => {
  it("renders Fit/Gap guidance in empty state when no vacancies exist", async () => {
    vi.spyOn(vacanciesApi, "list").mockResolvedValue({
      data: { vacancies: [], meta: { current_page: 1, total_pages: 1, total_count: 0, per_page: 20 } },
    } as any);

    render(
      <MemoryRouter>
        <VacancyListPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("No vacancies yet.")).toBeInTheDocument();
    expect(screen.getByText(/Fit\/Gap/i)).toBeInTheDocument();
  });
});
