Feature: Auction details and bidding

  Scenario: View auction details and bid history
    Given an auction with bids exists
    When I open the auction detail page
    Then I should see the auction title and bid history entries

  Scenario: Successful bid updates highest bid
    Given I am logged in as "buyer" with user id 2
    And an auction accepts higher bids
    When I place a higher bid
    Then the highest bid should update on the page

  Scenario: Quick bid option submits the next increment
    Given I am logged in as "buyer" with user id 2
    And an auction accepts higher bids
    When I choose a quick bid option
    Then my quick bid should be submitted at the minimum increment

  Scenario: Low bid shows an error
    Given I am logged in as "buyer" with user id 2
    And an auction rejects low bids
    When I place a higher bid
    Then I should see a bid error message

  Scenario: Bid API failure shows an error
    Given I am logged in as "buyer" with user id 2
    And an auction with bids exists
    And the bid API returns an error
    When I place a higher bid
    Then I should see a bid failure message

  Scenario: Guests are prompted to log in to bid
    Given an auction with bids exists
    When I open the auction detail page
    Then I should see a login prompt to bid

  Scenario: Sellers cannot bid on their own auction
    Given I am logged in as "seller" with user id 1
    And an auction with bids exists
    When I submit a bid on my own auction
    Then I should see a self-bid error message
