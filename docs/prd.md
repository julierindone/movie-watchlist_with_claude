# Product Requirements Document
version: 1.5.0

## Description
Add a "Clear all filters" button to the watchlist page (`watchlist.html`) that resets every existing filter control back to its default ("All") value in a single click, so the user doesn't have to reset each dropdown individually.

## Trigger
A developer invokes the orchestrator with this PRD. The workflow is initiated manually; there is no automated hook.

## Actions
1. Read `watchlist.html` (`#filter-wrapper`: `genre-filter-select`, `watched-filter-select`, `tag-filter-select`, `streaming-filter-select`) and `src/watchlist.js` (the existing filter-read/apply logic, e.g. wherever these four selects' values are read to filter the rendered list) to understand the existing filter conventions before changing anything.
2. Add one "Clear all filters" button inside `#filter-wrapper` in `watchlist.html`, after the existing filter controls.
3. Wire a click handler (in `src/watchlist.js`, following this file's existing event-wiring conventions) that resets all four filter `<select>` elements — `genre-filter-select`, `watched-filter-select`, `tag-filter-select`, `streaming-filter-select` — to their default "All" option, then re-applies/re-renders the watchlist the same way an individual filter change already does today.
4. The sort dropdown (`sort-select`) is unrelated to filtering and must not be reset by this button.

## Decision Events
- Scope is explicitly limited to the filters that exist today on the watchlist page: genre, watched-status, tag, and streaming-availability. There is no user-rating filter and no search box on this page (user ratings are set per-card, not filtered; search lives on the separate search page, `index.html`) — confirmed with the human 2026-12-07, so this PRD does not add either.
- Clearing resets each select to its existing default option ("All Genres" / "All" / "All Tags" / "All"), not to any other state.

## Non-goals / Future plans
- No new user-rating filter control.
- No search box on the watchlist page.
- No change to the sort dropdown or sort behavior.

## Acceptance Criteria
- Clicking "Clear all filters" resets `genre-filter-select`, `watched-filter-select`, `tag-filter-select`, and `streaming-filter-select` to their default "All" option, all in one click.
- After clicking, the rendered watchlist reflects the now-unfiltered (full) list, the same as if each filter had been individually reset.
- The sort order/selection is unaffected by this button.
- Existing tests continue to pass, and new tests cover the clear-all-filters button resetting all four selects and the re-render it triggers. Note that mcp__coursetools__test_runner is a dummy; main agent has permission to run `npx run vitest` after one, combined confirmation ask.
