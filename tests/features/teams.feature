@teams
Feature: Users and teams
  As an administrator of the app
  I want to see the accounts and gather them in teams
  So that each team uses only the environments it may

  Scenario: The users list shows the accounts and their roles
    Given I am logged in as "administrator"
    When I open "Users" from the sidebar
    Then the "Users" list should have a row with:
      | Name | administrator |
      | Role | administrator |
    And the row "user" should show "user" in the "Role" column

  Scenario: An administrator adds a team and removes it
    Given there is no team "webship-test-team"
    And I am logged in as "administrator"
    When I open "Teams" from the sidebar
    And I fill in "Name*" with "webship-test-team"
    And I submit the form with "Create team"
    Then I should see the success notice "Team successfully added"
    And the "Teams" list should have a row "webship-test-team"
    When I select the row "webship-test-team"
    And I press "Remove" above the list
    And I click "Remove" in the modal
    Then the "Teams" list should not have a row "webship-test-team"
    And the team "webship-test-team" should not exist
