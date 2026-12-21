@resources
Feature: Images, volumes and networks
  As a person who looks after the containers of a team
  I want to see the images, volumes and networks, and add and remove my own
  So that the environment holds only what is used

  Scenario: The images list shows the images of the engine
    Given I am logged in as "administrator"
    When I open "Images" from the sidebar
    Then the "Images" list should have a row with:
      | Tags | alpine:3.21 |
    And the "Images" list should have a row with:
      | Tags | webship-idle:1.0 |

  Scenario: An administrator adds a volume and removes it
    Given there is no volume "webship-test-data"
    And I am logged in as "administrator"
    When I open "Volumes" from the sidebar
    Then the "Volumes" list should have a row "webship-data"
    When I press "Add volume" above the list
    And I fill in "Name" with "webship-test-data"
    And I submit the form with "Create the volume"
    Then I should see the success notice "Volume successfully created"
    And the "Volumes" list should have a row "webship-test-data"
    When I select the row "webship-test-data"
    And I press "Remove" above the list
    And I click "Remove" in the modal
    Then I should see the notice "Volume successfully removed"
    And the list should not have a row "webship-test-data"
    And the volume "webship-test-data" should not exist

  Scenario: An administrator adds a network and removes it
    Given there is no network "webship-test-net"
    And I am logged in as "administrator"
    When I open "Networks" from the sidebar
    Then the "Networks" list should have a row with:
      | Name   | webship-net |
      | Driver | bridge      |
    When I press "Add network" above the list
    And I fill in "Name" with "webship-test-net"
    And I submit the form with "Create the network"
    Then I should see the success notice "Network successfully created"
    And the network "webship-test-net" should exist
    And the "Networks" list should have a row "webship-test-net"
    When I select the row "webship-test-net"
    And I press "Remove" above the list
    And I click "Remove" in the modal
    Then I should see the notice "Network successfully removed"
    And the network "webship-test-net" should not exist
