@stacks
Feature: Stacks
  As a person who looks after the containers of a team
  I want to deploy a stack from a compose file and remove it
  So that a set of services starts and stops together

  Scenario: An administrator deploys a stack from a compose file and removes it
    Given there is no stack "webship-test-stack"
    And I am logged in as "administrator"
    When I open "Stacks" from the sidebar
    And I press "Add stack" above the list
    And I fill in "Name*" with "webship-test-stack"
    And I pick the "Upload" choice
    And I upload the compose file "compose.yml"
    And I submit the form with "Deploy the stack"
    Then I should see the success notice "Stack successfully created"
    And the stack "webship-test-stack" should exist
    And the container "webship-test-stack-idle-1" should exist
    When I open "Stacks" from the sidebar
    Then the "Stacks" list should have a row "webship-test-stack"
    When I select the row "webship-test-stack"
    And I press "Remove" above the list
    And I click "Remove" in the modal
    Then I should see the notice "Stack successfully removed"
    And the stack "webship-test-stack" should not exist
    And the container "webship-test-stack-idle-1" should not exist
