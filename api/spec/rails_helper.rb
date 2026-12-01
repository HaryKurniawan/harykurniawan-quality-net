# frozen_string_literal: true

ENV['RAILS_ENV'] ||= 'test'
ENV['SECRET_KEY_BASE'] ||= 'test_secret_key_base_for_ci_only_not_prod'
ENV['ALLOWED_ORIGINS'] ||= 'http://localhost:5173'
ENV['REDIS_URL'] ||= 'redis://localhost:6379/1'
ENV['GEMINI_API_KEY'] ||= 'test-dummy-key'

require_relative '../config/environment'
abort('The Rails environment is running in production mode!') if Rails.env.production?
require 'rspec/rails'
require 'sidekiq/testing'

Sidekiq::Testing.fake!

RSpec.configure do |config|
  config.use_transactional_fixtures = true
  config.infer_spec_type_from_file_location!
  config.filter_rails_from_backtrace!

  config.before(:each) do
    Current.clear
    Sidekiq::Worker.clear_all
  end
end
