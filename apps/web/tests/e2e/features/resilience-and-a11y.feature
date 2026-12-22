Feature: Resilience, Persistence, Security & Accessibility
  As a platform and product stakeholder
  I want the store locator to handle upstream failures gracefully, persist display preferences cleanly, protect its GraphQL BFF, and meet WCAG 2.1 AA
  So that the application is reliable, secure, and accessible for all customers

  Scenario: Reject unsupported Federation queries at the BFF GraphQL proxy
    When I send an unallowlisted GraphQL query "{ _service { sdl } }" to "/api/graphql"
    Then the BFF response status should be 400

  Scenario: Display error state on GraphQL failure and recover cleanly on retry
    Given I open the store locator at "2026-01-12T11:00:00Z"
    And the GraphQL BFF returns 502 errors until recovery
    When I click the "Free parking" filter button
    Then error alerts should be shown for both the store grid and the map
    And stale toolbar text "Showing 1–12 of 806 stores" should be hidden
    When the GraphQL BFF recovers and I click "Try again"
    Then the store grid and map error alerts should disappear and stores should be visible

  Scenario: Persist page size and view mode via SSR cookies without polluting the URL
    Given I open the store locator at "2026-01-12T11:00:00Z"
    When I select "24" items per page and switch to "List" view
    Then I should see 24 store cards
    And the URL should not contain "pageSize=" or "view="
    When I reload the page
    Then the reloaded SSR page should immediately show 24 store cards in "List" view without a map

  Scenario: Pass automated WCAG 2.1 AA accessibility checks on main view, map, combobox, and detail modal
    Given reduced motion is enabled
    And I open the store locator at "2026-01-12T11:00:00Z"
    Then the split view with interactive map should have zero WCAG 2.1 AA accessibility violations
    When I open search suggestions for "Eindh"
    Then the open combobox suggestions should have zero WCAG 2.1 AA accessibility violations
    When I switch to "List" view
    Then the main view should have zero WCAG 2.1 AA accessibility violations
    When I open details for the first visible store
    Then the open detail dialog should have zero WCAG 2.1 AA accessibility violations
