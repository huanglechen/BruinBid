Feature: Signup

  Scenario: User signs up successfully via live API
    Given I am on the signup page
    When I complete the signup form with a unique user
    Then I should be redirected to the login page

  Scenario: Invalid email shows validation
    Given I am on the signup page
    When I enter an invalid email during signup
    Then I should see an email validation error
