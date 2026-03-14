Feature: Balance top up

  Scenario: Logged-in user tops up from preset amount
    Given I am logged in as "alice" with user id 1
    And top up API accepts balance updates
    When I select a preset top up amount
    Then my balance top up should succeed

  Scenario: Logged-in user withdraws a preset amount
    Given I am logged in as "alice" with user id 1 and balance 50
    And withdraw API accepts balance withdrawals
    When I withdraw a preset amount
    Then my withdrawal should succeed

  Scenario: Withdrawal blocked when amount exceeds balance
    Given I am logged in as "alice" with user id 1 and balance 10
    When I try to withdraw more than I have
    Then I should see a withdrawal error message

  Scenario: Withdrawal unavailable with zero balance
    Given I am logged in as "alice" with user id 1 and balance 0
    When I visit the withdraw page
    Then I should see a zero balance withdrawal message

  Scenario: Withdrawal API failure surfaces an error
    Given I am logged in as "alice" with user id 1 and balance 25
    And withdraw API rejects withdrawals
    When I withdraw a preset amount
    Then I should see a withdrawal failure message
