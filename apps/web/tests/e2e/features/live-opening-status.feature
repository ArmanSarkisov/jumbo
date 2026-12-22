Feature: Live Store Opening Status
  As a Jumbo customer keeping the store locator open
  I want store open/closed status to update at exact opening and closing minutes without idle polling
  So that I always see accurate opening hours across cards, map popups, and detail dialogs

  Scenario: Flip card, map popup, and open detail dialog synchronously at 21:00 without polling GraphQL
    Given the virtual clock is installed at "2026-01-12T19:58:43.000Z" with live GraphQL time syncing
    When I open "/en-NL?q=3126" and begin tracking live search requests
    Then store "3126" should show status "Open now" and "Open until 21:00"
    When I open the map popup and detail dialog for store "3126"
    Then store "3126" card, map popup, and open detail dialog should all show "Open now"
    When I pause the virtual clock at "2026-01-12T19:59:59.900Z"
    Then store "3126" card, map popup, and open detail dialog should all show "Open now"
    When I advance the virtual clock by 100 milliseconds
    Then store "3126" card, map popup, and open detail dialog should all show "Closed" and "Opens Tomorrow at 08:00"
    And zero live GetStores GraphQL requests should have been sent

  Scenario: Hide closing store immediately under Open now filter while keeping its open dialog visible
    Given the virtual clock is installed at "2026-01-12T19:58:43.000Z" with delayed GraphQL refreshes after "2026-01-12T20:00:00.000Z"
    When I open "/en-NL?q=3126" and enable the "Open now" filter
    And I open details for store "3126"
    Then the open detail dialog should show "Open now"
    When I advance the virtual clock by 77000 milliseconds
    Then store card "3126" should be hidden from the filtered list
    And the open detail dialog should remain visible with "Closed" and "Opens Tomorrow at 08:00"
    When I release the delayed GraphQL refresh
    Then store card "3126" should remain hidden and the detail dialog should stay visible

  Scenario: Make zero time-driven search requests across 10 idle visible minutes
    Given the virtual clock is installed at "2026-01-12T13:05:10.000Z" counting GetStores requests
    When I open "/en-NL" and arm idle search request tracking
    And I advance the virtual clock by 600000 milliseconds
    Then zero live GetStores GraphQL requests should have been sent

  Scenario: Keep global open count and off-page pins consistent at 21:00 with Open now off
    Given independent browser clock at "2026-01-12T19:59:50.000Z" and server clock at "2026-01-12T19:59:50.000Z"
    When I enter live mode on "/en-NL" from frozen snapshot "2026-01-12T19:59:50.000Z"
    Then I should see "562 open right now"
    And the interactive map should be visible with "790 stores on map"
    When I advance both browser and server clocks by 10000 milliseconds
    Then I should see "156 open right now"
    And zero live GetStores GraphQL requests should have been sent

  Scenario: Bound refreshes when browser clock is ahead of a permanently fixed server
    Given independent browser clock at "2026-01-12T19:59:50.000Z" and server clock at "2026-01-12T19:59:50.000Z"
    When I enter live mode on "/en-NL" from frozen snapshot "2026-01-12T19:59:50.000Z"
    And I activate the "Open now" filter and reset live request counters
    And I advance only the browser clock by 10000 milliseconds
    And I advance only the browser clock by 10000 milliseconds
    And I advance only the browser clock by 180000 milliseconds
    Then at most 2 live GetStores GraphQL requests should have been sent
    And zero live GetStoreMapPins GraphQL requests should have been sent

  Scenario: Clamp and canonicalize out-of-range page after Monday 21:00 closing transition with Open now active
    Given independent browser clock at "2026-01-12T19:59:50.000Z" and server clock at "2026-01-12T19:59:50.000Z"
    When I enter live mode on "/en-NL?openNow=true&page=47" from frozen snapshot "2026-01-12T19:59:50.000Z"
    Then I should see "Showing 553–562 of 562 stores"
    And I should see "Page 47 of 47"
    When I advance both browser and server clocks by 10000 milliseconds
    Then I should see "Showing 145–156 of 156 stores"
    And I should see "Page 13 of 13"
    And the URL should match "/en-NL\\?.*page=13"
