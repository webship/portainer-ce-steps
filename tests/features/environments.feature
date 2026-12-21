@environments
Feature: Environments, the sidebar and the dashboard
  As a person who looks after the containers of a team
  I want to see the environments I may use and what each one holds
  So that I know where things run before I change them

  Scenario: The home page lists the environment, and it is up
    Given I am logged in as "administrator"
    Then the environment "local" should be listed
    And the environment "local" should be "Up"
    And the environment "production" should not be listed

  Scenario: The dashboard of an environment counts what it holds
    Given I am logged in as "administrator"
    When I open the environment "local"
    Then the dashboard should count 2 containers
    And the dashboard should count 2 images
    And the dashboard should count 1 volume
    And the dashboard should count 0 stacks
    And the "URL" detail should show "engine:2375"

  Scenario: The sidebar of an administrator offers the administration pages
    Given I am logged in as "administrator"
    Then the sidebar should offer "Users"
    And the sidebar should offer "Teams"
    When I open "Teams" from the sidebar
    Then the "Teams" list should have a row "Operators"

  Scenario: A standard user sees the environment of the team, and no administration
    Given I am logged in as "user"
    Then the environment "local" should be listed
    And the sidebar should not offer "Users"
    And the sidebar should not offer "Settings"
    When I open the environment
    Then the sidebar should offer "Containers"
