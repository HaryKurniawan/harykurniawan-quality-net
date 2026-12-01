# frozen_string_literal: true

require 'rails_helper'

RSpec.describe FitGap::Engine do
  let!(:org) do
    Organization.create!(name: 'Test Corp', scheme: 'test-corp', identifier: 'test-corp', host: 'test.local')
  end

  it 'F-04: persists required_level and is_override in skill_comparisons when override exists' do
    Current.using(organization: org, tenant_id: org.id) do
      assessment = Assessment.create!(tenant_id: org.id, created_by: 1, name: 'Frontend', time_limit_min: 30)
      session = assessment.sessions.create!(tenant_id: org.id, status: 'ended')
      portfolio = session.create_portfolio!(generation_status: 'complete', generated_at: Time.current)
      skill = portfolio.portfolio_skills.create!(
        skill_id: 'sk-eng-001',
        skill_label: 'React',
        ai_level: 2,
        ai_confidence: 'high',
        evidence: ['Built hooks'],
        competency_summary: 'Functional'
      )
      skill.create_assessor_override!(ai_level: 2, override_level: 4, overridden_by: 1, assessor_notes: 'Stronger in review')

      vacancy = Vacancy.create!(tenant_id: org.id, created_by: 1, role_title: 'Senior Frontend')
      vacancy.vacancy_skills.create!(skill_id: 'sk-eng-001', skill_label: 'React', expected_level: 4)

      fake_gemini = instance_double(
        Gemini::HttpClient,
        generate_content: { 'culture_narrative' => 'Good fit.', 'overall_narrative' => 'Proceed.' }
      )

      report = described_class.new(portfolio: portfolio, vacancy: vacancy, gemini_client: fake_gemini).call
      report.reload

      comp = report.skill_comparisons.first
      expect(comp['required_level']).to eq(4)
      expect(comp['candidate_level']).to eq(4)
      expect(comp['result']).to eq('match')
      expect(comp['is_override']).to eq(true)
    end
  end
end
