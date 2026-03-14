Feature: Auctions listing and creation

  Scenario: Logged-in user creates a valid auction
    Given I am logged in as "seller" with user id 1
    And auction create APIs accept new listings
    When I submit a valid auction form
    Then I should land on the home page and see the new auction in the list

  Scenario: Missing title shows an error
    Given I am logged in as "seller" with user id 1
    When I submit an auction form without a title
    Then I should see an auction creation error message

  Scenario: Active auctions show on the homepage
    Given active auctions exist on the server
    When I visit the homepage
    Then I should see active auction cards
