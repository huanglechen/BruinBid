Feature: Notifications

  Scenario: View and mark notifications as read
    Given I am logged in as "charlie" with user id 3 for notifications
    When I open the notifications dropdown
    Then I should see my unread notifications
    When I mark all notifications as read
    Then the unread badge should disappear
