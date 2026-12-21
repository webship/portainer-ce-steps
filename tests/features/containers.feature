@containers
Feature: Containers
  As a person who looks after the containers of a team
  I want to add a container, stop it, start it and remove it
  So that what runs is what the team needs

  Scenario: The list shows the containers of the environment and their state
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the "Containers" list should have a row "webship-web"
    And the list should have a row with:
      | Name  | webship-worker |
      | State | exited         |
    And the row "webship-web" should show "running" in the "State" column
    When I search the list for "worker"
    Then the list should show 1 row
    And the list should not have a row "webship-web"

  Scenario: A container's own page shows its state
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I open the row "webship-web"
    Then the "Name" detail should show "webship-web"
    And the "Status" detail should show "Running"
    And the "Status" detail should not show "Exited"

  Scenario: An administrator adds a container, stops it, starts it and removes it
    Given there is no container "webship-test-web"
    And I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I press "Add container" above the list
    And I fill in "Name" with "webship-test-web"
    And I choose "webship-idle:1.0" in the "Image" field
    And I turn off the "Always pull the image" switch
    And I submit the form with "Deploy the container"
    Then I should see the success notice "Container successfully created"
    And the container "webship-test-web" should exist
    And the row "webship-test-web" should show "running" in the "State" column
    When I select the row "webship-test-web"
    And I press "Stop" above the list
    Then I should see the notice "Container successfully stopped"
    And the row "webship-test-web" should show "exited" in the "State" column
    When I select the row "webship-test-web"
    And I press "Start" above the list
    Then the row "webship-test-web" should show "running" in the "State" column
    When I select the row "webship-test-web"
    And I press "Remove" above the list
    And I click "Remove" in the modal
    Then I should see the notice "Container successfully removed"
    And the list should not have a row "webship-test-web"
    And the container "webship-test-web" should not exist
