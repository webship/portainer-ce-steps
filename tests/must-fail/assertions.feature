@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test site is not, at its last step. tests/check-must-fail.js runs them and checks
  that each one fails with the message of its description, a hint and the page, so that a step that would pass
  anywhere is caught. They only read the site; nothing they try is saved.

  Scenario: An account is not another
    Fails with: No session is open as "administrator".
    Given I am logged in as "user"
    Then I should be logged in as "administrator"

  Scenario: A signed-in account is not a visitor
    Fails with: A session is open, and it should not be.
    Given I am logged in as "user"
    Then I should not be logged in

  Scenario: A visitor is not signed in
    Fails with: No session is open.
    When I try to log in as "user" with a wrong password
    Then I should be logged in

  Scenario: An account that is not in the users registry
    Fails with: There is no account "manager" in worldParameters.users.
    Given I log in as "manager"

  Scenario: A wrong password is not refused with another message
    Fails with: The sign-in page does not say "Account disabled".
    When I try to log in as "user" with a wrong password
    Then the login should be refused with "Account disabled"

  Scenario: A right password is not refused
    Fails with: The sign-in was not refused: the session of "user" is open.
    Given I log in as "user"
    Then the login should be refused with "Unable to login"

  Scenario: A visitor has no user menu
    Fails with: There is no user menu to sign out from: nobody is signed in on this page.
    When I try to log in as "user" with a wrong password
    And I log out

  Scenario: The home page lists no environment that is not there
    Fails with: The home page lists no environment "production".
    Given I am logged in as "administrator"
    Then the environment "production" should be listed

  Scenario: The environment that is there is listed
    Fails with: The home page lists the environment "local".
    Given I am logged in as "administrator"
    Then the environment "local" should not be listed

  Scenario: An environment that is up is not down
    Fails with: The environment "local" is not "Down".
    Given I am logged in as "administrator"
    Then the environment "local" should be "Down"

  Scenario: The home page cannot open an environment that is not there
    Fails with: The home page lists no environment "production".
    Given I am logged in as "administrator"
    When I open the environment "production"

  Scenario: The sidebar has no link that is not there
    Fails with: The sidebar has no link "Galaxies".
    Given I am logged in as "administrator"
    When I open "Galaxies" from the sidebar

  Scenario: A standard user is not offered the users
    Fails with: The sidebar does not offer "Users".
    Given I am logged in as "user"
    Then the sidebar should offer "Users"

  Scenario: An administrator is offered the users
    Fails with: The sidebar offers "Users".
    Given I am logged in as "administrator"
    Then the sidebar should not offer "Users"

  Scenario: The dashboard does not count another number
    Fails with: The dashboard does not count 9 containers.
    Given I am logged in as "administrator"
    When I open the environment
    Then the dashboard should count 9 containers

  Scenario: The dashboard counts what it counts
    Fails with: The dashboard counts 2 images.
    Given I am logged in as "administrator"
    When I open the environment
    Then the dashboard should not count 2 images

  Scenario: No notice shows that was not given
    Fails with: The page shows no notice "Container successfully created".
    Given I am logged in as "administrator"
    Then I should see the notice "Container successfully created"

  Scenario: A detail does not show another value
    Fails with: The "Status" detail does not show "Exited".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I open the row "webship-web"
    Then the "Status" detail should show "Exited"

  Scenario: A page has no detail that is not there
    Fails with: The page shows no detail "Colour".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I open the row "webship-web"
    Then the "Colour" detail should show "blue"

  Scenario: A page without a list has no list
    Fails with: The page shows no list "Containers".
    Given I am logged in as "administrator"
    When I open the environment
    And I search the "Containers" list for "web"

  Scenario: A list has no row that is not there
    Fails with: The list has no row "webship-nothing".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the list should have a row "webship-nothing"

  Scenario: A list has the row that is there
    Fails with: The list has a row "webship-web".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the list should not have a row "webship-web"

  Scenario: A list has no column that is not there
    Fails with: The list has no column "Colour".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the list should have a row with:
      | Name   | webship-web |
      | Colour | blue        |

  Scenario: A list has no row with other values
    Fails with: The list has no row with Name "webship-web", State "exited".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the list should have a row with:
      | Name  | webship-web |
      | State | exited      |

  Scenario: A row does not show another state
    Fails with: The row "webship-web" does not show "exited" in the "State" column.
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the row "webship-web" should show "exited" in the "State" column

  Scenario: A list does not show another number of rows
    Fails with: The list does not show 7 rows.
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the list should show 7 rows

  Scenario: A row that is not there cannot be selected
    Fails with: The list has no row "webship-nothing".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I select the row "webship-nothing"

  Scenario: A list offers no button that is not there
    Fails with: The list offers no button "Explode".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I press "Explode" above the list

  Scenario: A form has no choices field that is not there
    Fails with: The form has no field "Colour" that offers choices.
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I press "Add container" above the list
    And I choose "blue" in the "Colour" field

  Scenario: A choices field offers no choice that is not there
    Fails with: "Image" offered no option "webship-nothing:9".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I press "Add container" above the list
    And I choose "webship-nothing:9" in the "Image" field

  Scenario: A page has no switch that is not there
    Fails with: The page has no switch "Turbo".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I press "Add container" above the list
    And I turn on the "Turbo" switch

  Scenario: A form has no button that is not there
    Fails with: The page has no button "Launch".
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    And I press "Add container" above the list
    And I submit the form with "Launch"

  Scenario: A form offers no choice that is not there
    Fails with: The form offers no choice "Telepathy".
    Given I am logged in as "administrator"
    When I open "Stacks" from the sidebar
    And I press "Add stack" above the list
    And I pick the "Telepathy" choice

  Scenario: A container that is not there does not exist
    Fails with: There is no container "webship-nothing".
    Given I am logged in as "administrator"
    Then the container "webship-nothing" should exist

  Scenario: A volume that is there exists
    Fails with: The volume "webship-data" exists.
    Given I am logged in as "administrator"
    Then the volume "webship-data" should not exist
