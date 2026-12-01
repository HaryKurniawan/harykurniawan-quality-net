# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Assessments, Sessions & Core Invariants', type: :request do
  let!(:org) do
    Organization.create!(name: 'Test Corp', scheme: 'test-corp', identifier: 'test-corp', host: 'test.local')
  end
  let(:token) { JsonWebToken.encode({ user_id: 1, role: 'admin', scheme: 'test-corp' }) }
  let(:headers) { { 'Authorization' => "Bearer #{token}" } }

  it 'F-01: Session#invite_url points to web frontend URL rather than API port 3001' do
    Current.using(organization: org, tenant_id: org.id) do
      assessment = Assessment.create!(tenant_id: org.id, created_by: 1, name: 'Backend Eng', time_limit_min: 30)
      session = assessment.sessions.create!(tenant_id: org.id)
      expect(session.invite_url).to include('5173')
      expect(session.invite_url).to end_with("/interview/#{session.invite_token}")
    end
  end

  it 'F-09: AssessmentsController#create does not report system_prompt_generated: true while worker is queued' do
    post '/api/v1/assessments',
         params: {
           assessment: {
             name: 'Staff Engineer',
             time_limit_min: 45,
             language: 'en',
             assessment_skills_attributes: [
               {
                 skill_id: 'sk-eng-001',
                 skill_label: 'System Design',
                 is_custom: false,
                 l1_anchor: 'L1',
                 l2_anchor: 'L2',
                 l3_anchor: 'L3',
                 l4_anchor: 'L4',
                 l5_anchor: 'L5',
                 expected_level: 4,
                 display_order: 0
               }
             ]
           }
         },
         headers: headers

    expect(response).to have_http_status(:created)
    body = JSON.parse(response.body)
    expect(body['system_prompt_generated']).to eq(false)
    expect(SystemPromptGeneratorWorker.jobs.size).to eq(1)
  end

  it 'F-10: cors initializer does not raise KeyError when ALLOWED_ORIGINS is unset' do
    cors_src = File.read(Rails.root.join('config/initializers/cors.rb'))
    expect(cors_src).to include("ENV.fetch('ALLOWED_ORIGINS',")
  end

  it 'enforces probe_count >= 2 gate in Coverage::StateEngine' do
    expect(Coverage::StateEngine.resolve_state(current_state: 'not_yet', proposed_state: 'covered', probe_count: 1)).to eq('initiated')
    expect(Coverage::StateEngine.resolve_state(current_state: 'initiated', proposed_state: 'covered', probe_count: 2)).to eq('covered')
  end

  it 'persists ended session state and creates pending portfolio in Sessions::EndHandler' do
    Current.using(organization: org, tenant_id: org.id) do
      assessment = Assessment.create!(tenant_id: org.id, created_by: 1, name: 'QA Eng', time_limit_min: 30)
      session = assessment.sessions.create!(tenant_id: org.id, status: 'active', started_at: 5.minutes.ago)

      Sessions::EndHandler.new(session).call(reason: 'manual_assessor')
      session.reload

      expect(session.status).to eq('ended')
      expect(session.end_reason).to eq('manual_assessor')
      expect(session.duration_seconds).to be >= 290
      expect(session.portfolio).to be_present
      expect(session.portfolio.generation_status).to eq('pending')
    end
  end
end
