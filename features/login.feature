Feature: Login
  Users can sign in to access their account

  Scenario: Successful login navigates to home
    Given I am on the login page
    When I log in with valid credentials
    Then I should land on the home page
    And I should see my username in the navigation

  Scenario: Invalid credentials show an error
    Given I am on the login page
    When I log in with invalid credentials
    Then I should stay on the login page with a login error
