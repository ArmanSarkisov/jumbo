Feature: Jumbo Store Locator
  As a Jumbo customer
  I want to browse, search, filter, inspect, localize, and view stores on a map
  So that I can quickly find an open Jumbo store near me

  Scenario: Browse the paginated overview of all stores
    Given I visit the root URL "/"
    Then the URL should match "/en-NL$"
    When I open the store locator at "2026-01-12T11:00:00Z"
    Then the main heading should contain "Find a Jumbo store near you"
    And I should see "Showing 1–12 of 806 stores"
    And I should see 12 store cards with name, address, Jumbo website link, and "Open now" status
    When I click the "Next" pagination button
    Then the URL should match "/en-NL\\?.*page=2"
    And I should see "Showing 13–24 of 806 stores"

  Scenario: See when a closed store opens next and switch locales
    Given I open the store locator for query "3126" at "2026-01-12T21:30:00Z"
    Then the page language should be "en-NL"
    And store "3126" should show status "Closed" and "Opens Tomorrow at 08:00"
    When I switch the language to "NL"
    Then the URL should match "/nl-NL\\?.*q=3126"
    And the page language should be "nl-NL"
    And store "3126" should show status "Gesloten" and "Opent Morgen om 08:00"

  Scenario: Submit free-text search, select autocomplete via keyboard, and reset filters
    Given I open the store locator at "2026-01-12T11:00:00Z"
    When I submit free-text search "plein" with Enter
    Then the URL should match "/en-NL\\?.*q=plein"
    And no detail dialog should be open
    When I search for "Eindh" and choose the city suggestion "Eindhoven" via keyboard
    Then the URL should match "/en-NL\\?.*city=Eindhoven"
    And I should see "Showing 1–12 of 14 stores"
    And global facet counts should be hidden while filters are active
    When I reset all active filters
    Then I should see "Showing 1–12 of 806 stores"

  Scenario: View store details, weekly opening hours, and facilities in an accessible dialog
    Given I open the store locator for query "3126" at "2026-01-12T11:00:00Z"
    When I open details for store "3126"
    Then the detail dialog should display "Jumbo Eindhoven Nederlandplein" with an opening hours table
    And the detail dialog should list facilities "Free parking" and "Home delivery"
    When I press Escape to close the detail dialog
    Then the detail dialog should be hidden
    And store "3126" should not have a highlighted selection ring

  Scenario: Explore the interactive map without page scroll on zoom and highlight cards from pins
    Given I open the store locator for city "Eindhoven" at "2026-01-12T11:00:00Z"
    Then the interactive map should be visible with "14 stores on map"
    When I scroll the page to 120 pixels and zoom the map in and out
    Then the page vertical scroll position should remain unchanged
    When I open the store locator for query "3126" at "2026-01-12T11:00:00Z"
    And I click the first map pin
    Then store "3126" should have a highlighted selection ring
    When I close the map popup
    Then store "3126" should not have a highlighted selection ring

  Scenario: Default to List view on mobile without fetching map pins
    Given I use a mobile viewport of 375 by 812 pixels
    And I track map pin GraphQL requests
    When I open the store locator at "2026-01-12T11:00:00Z"
    Then the "List" view button should be active
    And the interactive map should not be rendered
    And no map pin GraphQL requests should have been sent

  Scenario: Canonicalize out-of-range page URLs without inverted ranges or broken Back navigation
    Given I open the store locator at "2026-01-12T11:00:00Z"
    When I navigate to "/en-NL?at=2026-01-12T11:00:00Z&page=999&utm_source=test"
    Then the URL should match "/en-NL\\?.*page=68"
    And the URL should match "utm_source=test"
    And I should see "Showing 805–806 of 806 stores"
    And I should see "Page 68 of 68"
    When I navigate back in the browser
    Then the URL should not contain "page="
    When I navigate to "/en-NL?at=2026-01-12T11:00:00Z&q=nonexistentxyz&page=5"
    Then the URL should not contain "page="
    And I should see the empty results heading "No Jumbo stores found"

  Scenario: Resolve delayed Show on map selection on mobile after map initializes
    Given I use a mobile viewport of 375 by 812 pixels
    And I open the store locator for query "3126" at "2026-01-12T11:00:00Z"
    And I delay map pin GraphQL responses until released
    When I click "Show on map" on store "3126"
    And I wait for the Leaflet map container to initialize
    And I release the delayed map pin GraphQL response
    Then the map popup should be open with "Jumbo Eindhoven Nederlandplein"
    When I close the map popup
    Then no map popup should be open

  Scenario: Distinguish unknown opening hours from confirmed closures in EN and NL
    Given I open the store locator for query "3071" at "2026-01-12T11:00:00Z"
    Then store "3071" should show unknown hours "Opening hours unavailable" and not "Closed"
    And the first map pin should have unknown status styling
    When I open details for store "3071"
    Then the detail dialog should show unknown hours "Opening hours unavailable" without a 7-day closed table
    When I press Escape to close the detail dialog
    And I switch the language to "NL"
    Then store "3071" should show unknown hours "Openingstijden niet beschikbaar" and not "Gesloten"
    When I open details for store "3071"
    Then the detail dialog should show unknown hours "Openingstijden niet beschikbaar" without a 7-day closed table
    When I press Escape to close the detail dialog
    And I open the store locator for query "4954" at "2026-01-12T11:00:00Z"
    Then store "4954" should show unknown hours "Opening hours unavailable" and not "Closed"
