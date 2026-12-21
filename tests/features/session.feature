@session
Feature: Signing in and out
  As a person who looks after the containers of a team
  I want to sign in with my own account and out again
  So that only the accounts of the app change what runs

  Scenario: An administrator signs in and signs out
    Given I log in as "administrator"
    Then I should be logged in as "administrator"
    And I should see "Home"
    When I log out
    Then I should not be logged in

  Scenario: A standard user signs in
    Given I log in as "user"
    Then I should be logged in as "user"
    And I should not be logged in as "administrator"

  Scenario: A wrong password is refused
    When I try to log in as "administrator" with a wrong password
    Then the login should be refused with "Unable to login"
    And I should see the error notice "Failure"
    And I should not be logged in

  Scenario: An unknown account is refused
    When I try to log in with the username "nobody" and the password "Not-the-password-1"
    Then the login should be refused with "Unable to login"
