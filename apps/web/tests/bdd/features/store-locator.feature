Feature: Jumbo Store Locator
  As a Jumbo customer
  I want to browse, search, inspect, and localize store information
  So that I can quickly find an open Jumbo store near me

  Scenario: Browse the paginated overview of all stores
    Given I open the store locator at "2026-01-12T11:00:00Z"
    Then I should see "Showing 1–12 of 806 stores"
    And I should see 12 store cards with name, address, website link, and "Open now" status
    When I click the "Next" pagination button
    Then I should see "Showing 13–24 of 806 stores"

  Scenario: See when a closed store opens next
    Given I open the store locator for query "3126" at "2026-01-12T21:30:00Z"
    Then store "3126" should show status "Closed" and "Opens Tomorrow at 08:00"

  Scenario: Filter stores with search autocomplete and reset filters
    Given I open the store locator at "2026-01-12T11:00:00Z"
    When I search for "Eindh" and choose the city suggestion "Eindhoven"
    Then I should see "Showing 1–12 of 14 stores"
    When I reset all active filters
    Then I should see "Showing 1–12 of 806 stores"

  Scenario: View store details, opening hours, and facilities
    Given I open the store locator for query "3126" at "2026-01-12T11:00:00Z"
    When I open details for store "3126"
    Then the detail dialog should display "Jumbo Eindhoven Nederlandplein" with an opening hours table
    And the detail dialog should list facilities "Free parking" and "Home delivery"

  Scenario: Switch language to Dutch while keeping the active search
    Given I open the store locator for query "3126" at "2026-01-12T21:30:00Z"
    When I switch the language to "NL"
    Then the page language should be "nl-NL"
    And store "3126" should show status "Gesloten" and "Opent Morgen om 08:00"
