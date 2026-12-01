# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Tenant Isolation & Fail-Closed Resolution', type: :request do
  let!(:default_org) do
    Organization.find_or_create_by!(id: 0) do |o|
      o.name = 'Default Org'
      o.scheme = 'default'
      o.identifier = 'default'
      o.host = 'default.local'
    end
  end

  let!(:org_a) do
    Organization.create!(name: 'Tenant A', scheme: 'tenant-a', identifier: 'tenant-a', host: 'a.local')
  end

  let!(:org_b) do
    Organization.create!(name: 'Tenant B', scheme: 'tenant-b', identifier: 'tenant-b', host: 'b.local')
  end

  let(:token_a) { JsonWebToken.encode({ user_id: 101, role: 'admin', scheme: 'tenant-a' }) }
  let(:headers_a) { { 'Authorization' => "Bearer #{token_a}" } }

  def build_tenant_b_portfolio!
    Current.using(organization: org_b, tenant_id: org_b.id) do
      assessment = Assessment.create!(
        tenant_id: org_b.id,
        created_by: 201,
        name: 'Tenant B Assessment',
        time_limit_min: 30
      )
      session = assessment.sessions.create!(tenant_id: org_b.id, status: 'ended')
      portfolio = session.create_portfolio!(generation_status: 'complete', generated_at: Time.current)
      skill = portfolio.portfolio_skills.create!(
        skill_id: 'sk-eng-001',
        skill_label: 'React',
        ai_level: 3,
        ai_confidence: 'high',
        evidence: ['Quote 1'],
        competency_summary: 'Solid React skills.'
      )
      vacancy = Vacancy.create!(tenant_id: org_b.id, created_by: 201, role_title: 'Frontend')
      [portfolio, skill, vacancy]
    end
  end

  it 'F-02: prevents Tenant A from reading, exporting, triggering fitgap, or overriding Tenant B portfolio' do
    portfolio_b, skill_b, vacancy_b = build_tenant_b_portfolio!

    get "/api/v1/portfolios/#{portfolio_b.id}/export", params: { format: 'json' }, headers: headers_a
    expect(response).to have_http_status(:not_found)

    post "/api/v1/portfolios/#{portfolio_b.id}/fitgap", params: { vacancy_id: vacancy_b.id }, headers: headers_a
    expect(response).to have_http_status(:not_found)

    post "/api/v1/portfolio_skills/#{skill_b.id}/override",
         params: { override: { override_level: 1, assessor_notes: 'hacked' } },
         headers: headers_a
    expect(response).to have_http_status(:not_found)
    expect(AssessorOverride.where(portfolio_skill_id: skill_b.id).count).to eq(0)
  end

  it 'F-03: rejects unknown tenant scheme instead of falling back to default_organization (id=0)' do
    expect(Organization.identify('nonexistent-corp')).to be_nil

    bad_token = JsonWebToken.encode({ user_id: 999, role: 'admin', scheme: 'nonexistent-corp' })
    get '/api/v1/assessments', headers: { 'Authorization' => "Bearer #{bad_token}" }
    expect(response).to have_http_status(:forbidden)
  end
end
