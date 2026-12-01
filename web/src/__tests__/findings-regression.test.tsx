import fs from "node:fs";
import path from "node:path";
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ComparisonTable from "@/components/fitgap/ComparisonTable";
import LevelRadio from "@/components/assessment/LevelRadio";
import SkillPicker from "@/components/assessment/SkillPicker";
import AssessmentEditPage from "@/pages/assessments/AssessmentEditPage";
import { skillTaxonomiesApi } from "@/services/skillTaxonomies";
import { assessmentsApi } from "@/services/assessments";
import { api } from "@/services/api";
import type { SkillComparison } from "@/types";

const REPO_ROOT = path.resolve(__dirname, "../../..");

describe("Phase 1 Findings — Web & Seam Regression Net", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("F-01: web/.env.example and api.ts default port match api/config/puma.rb (3001)", () => {
    const pumaRb = fs.readFileSync(path.join(REPO_ROOT, "api/config/puma.rb"), "utf8");
    const envExample = fs.readFileSync(path.join(REPO_ROOT, "web/.env.example"), "utf8");
    const apiTs = fs.readFileSync(path.join(REPO_ROOT, "web/src/services/api.ts"), "utf8");

    expect(pumaRb).toMatch(/PORT['"],\s*3001/);
    expect(envExample).toContain("http://localhost:3001/api/v1");
    expect(envExample).toContain("ws://localhost:3001");
    expect(apiTs).toContain("http://localhost:3001/api/v1");
    expect(apiTs).toContain("ws://localhost:3001");
    expect(api.defaults.baseURL).toContain(":3001/api/v1");
  });

  it("F-04: ComparisonTable renders Required level from FitGap::Engine payload shape", () => {
    // Exact shape persisted by api/app/services/fit_gap/engine.rb
    const enginePayload = [
      {
        skill_label: "React / Frontend Development",
        skill_id: "sk-eng-001",
        candidate_level: 3,
        expected_level: 4,
        result: "gap",
        delta: -1,
        confidence: "high",
        is_override: true,
      },
    ] as unknown as SkillComparison[];

    render(<ComparisonTable comparisons={enginePayload} />);

    expect(screen.getByText("L4")).toBeInTheDocument();
    expect(screen.getByText("L3")).toBeInTheDocument();
    expect(screen.getByText("✏")).toBeInTheDocument();
  });

  it("F-05: SkillPicker preserves string skill_id when selecting a taxonomy skill", async () => {
    vi.spyOn(skillTaxonomiesApi, "list").mockResolvedValue({
      data: {
        skill_taxonomies: [
          {
            skill_id: "sk-eng-001",
            skill_label: "React / Frontend Development",
            category: "engineering",
            scope_include: "Hooks, state",
            scope_exclude: "jQuery",
            l1_anchor: "L1",
            l2_anchor: "L2",
            l3_anchor: "L3",
            l4_anchor: "L4",
            l5_anchor: "L5",
          },
        ],
      },
    } as any);

    const onSelect = vi.fn();
    render(<SkillPicker open={true} onOpenChange={() => {}} onSelect={onSelect} />);

    const item = await screen.findByText("React / Frontend Development");
    fireEvent.click(item);

    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        skill_id: "sk-eng-001",
        skill_label: "React / Frontend Development",
        is_custom: false,
      })
    );
  });

  it("F-06: AssessmentEditPage sends _destroy: true when an existing skill is removed", async () => {
    vi.spyOn(assessmentsApi, "get").mockResolvedValue({
      data: {
        assessment: {
          id: 1,
          name: "Senior Frontend",
          time_limit_min: 45,
          language: "en",
          skills: [
            {
              id: 101,
              skill_id: "sk-eng-001",
              skill_label: "React",
              is_custom: false,
              expected_level: 3,
              display_order: 0,
            },
            {
              id: 102,
              skill_id: "sk-eng-002",
              skill_label: "TypeScript",
              is_custom: false,
              expected_level: 4,
              display_order: 1,
            },
          ],
        },
      },
    } as any);

    const updateSpy = vi.spyOn(assessmentsApi, "update").mockResolvedValue({ data: {} } as any);

    render(
      <MemoryRouter initialEntries={["/assessments/1/edit"]}>
        <Routes>
          <Route path="/assessments/:id/edit" element={<AssessmentEditPage />} />
          <Route path="/assessments/:id/invite" element={<div>Invite</div>} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText("React");
    const removeButtons = screen.getAllByRole("button", { name: "Remove skill" });
    fireEvent.click(removeButtons[0]);

    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => expect(updateSpy).toHaveBeenCalled());
    const payload = updateSpy.mock.calls[0][1];
    expect(payload.assessment_skills_attributes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 101, _destroy: true }),
      ])
    );
  });

  it("F-07: LevelRadio generates unique DOM ids so clicking label on 2nd skill does not mutate 1st skill", () => {
    const onChange1 = vi.fn();
    const onChange2 = vi.fn();

    render(
      <div>
        <LevelRadio value={2} onChange={onChange1} />
        <LevelRadio value={2} onChange={onChange2} />
      </div>
    );

    const l5Labels = screen.getAllByText("L5");
    fireEvent.click(l5Labels[1]);

    expect(onChange1).not.toHaveBeenCalled();
    expect(onChange2).toHaveBeenCalledWith(5);
  });

  it("F-08: 401 on /auth/login does not hard-redirect window.location.href", async () => {
    const originalLocation = window.location;
    let assignedHref = "";
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        get href() {
          return assignedHref;
        },
        set href(v: string) {
          assignedHref = v;
        },
      },
    });

    const adapter = api.defaults.adapter;
    api.defaults.adapter = async (config) => {
      throw {
        isAxiosError: true,
        config,
        response: { status: 401, data: { errors: [{ message: "Invalid email or password" }] } },
      };
    };

    try {
      await expect(api.post("/auth/login", { email: "a@b.com", password: "bad" })).rejects.toBeTruthy();
      expect(assignedHref).toBe("");
    } finally {
      api.defaults.adapter = adapter;
      Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
    }
  });

  it("F-11: skillTaxonomiesApi.get type/contract matches API { skill } payload", () => {
    const serviceSrc = fs.readFileSync(
      path.join(REPO_ROOT, "web/src/services/skillTaxonomies.ts"),
      "utf8"
    );
    expect(serviceSrc).toContain("{ skill: SkillTaxonomy }");
  });
});
