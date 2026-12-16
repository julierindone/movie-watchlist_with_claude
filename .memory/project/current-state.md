# Current State

Last updated: 2026-12-16
Rewritten in place, not appended to — see `docs/memory-architecture.md` for why.

## Shipped

- Tag-entry autocomplete: a shared `<datalist id="tag-datalist">` (outside `#main-wrapper` so it survives re-renders) suggests tags already used elsewhere in the watchlist, wired via each card's tag `<input>`'s `list` attribute. Rebuilt from the existing `populateTagFilterOptions()` (no new call site), which changed from one shared early-return guard to two independent per-element guards so the datalist and the tag-filter `<select>` update independently. See `decisions/decision-011.md`.
- Sort (title/date/rating) and genre filter — Lesson 2
- Watched-status: `watched` boolean field, eye icon on watchlist cards, persists in localStorage — Lesson 3 Activation Exercise
- Watched-status filter dropdown on the watchlist page (`watchlist.html:50`, `src/watchlist.js:341-373`) — commit `fcc3eca`. (Line numbers corrected 2026-11-06 after a fresh-session check found they'd drifted as the file grew with later features — see iteration log Run 003.)
- User rating: `userRating` field (integer 1-10 or `null`) on the movie object, set/cleared via a native `<select>` toggled open by a `#user-rating-{imdbID}` button on watchlist cards only, sortable via the "User Rating" option (unrated last). See `decisions/decision-008.md` for the open/close mechanism.
- Streaming-availability badges: `streamingProviders` field (default `[]`, colocated/backfilled like `tags`/`notes`), `.streaming-providers` badge row or "Not currently available to stream." message on every watchlist card, a two-value "streaming available" filter dropdown, and a real fetch — `src/streamingFetch.js` calls TMDb's `/find` then `/movie/{id}/watch-providers`, reading `VITE_TMDB_API_KEY`. The fetch is called once, unconditionally, from `handleWatchlistIconClick()` in `src/watchlist.js` right before `addToWatchList()`, covering both the fuzzy-search add path (via `processWatchlistAdd()`) and the exact-search add path (where `movie.genre` is already present and `processWatchlistAdd()` is skipped) — a reviewer caught the exact-search path being missed when the fetch lived only inside `processWatchlistAdd()`, fixed same-day. See `decisions/decision-009.md`, including its caveats below.

## Deliberately absent, not a gap

- No eye icon on search-result cards. Deferred because adding it raises an unresolved question (see below), not because it was forgotten.

## Open questions — block related work

- Can a movie be marked watched without being on the watchlist?
  - If **no**: the eye icon has no reason to appear on search-result cards at all.
  - If **yes**: watched status needs a second, separate list in localStorage, which reopens the field-vs-array question `decisions/decision-001.md` settled.
  - Unresolved. Answer this before adding the search-result eye icon.

## Follow-ups — do not block the shipped feature, but need a human

- The TMDb choice and request/response shape in `src/streamingFetch.js` are based on moderate-confidence research (the researcher's web-search tool was non-functional for this query, so it answered from training knowledge only). A human should spot-check the real TMDb API docs and correct the code if the shape differs. See `decisions/decision-009.md` and `docs/tmdb-api-implementation-notes.md` (HO-07, 2026-12-16) for the endpoint/auth/response-shape summary with per-fact provenance, plus two open rate-limit and cost-tier research questions. A Researcher pass was attempted for those two questions on 2026-12-16, but its `web_search` tool was confirmed non-functional that session (identical canned, unrelated answer returned for both TMDb queries and an unrelated control query) — no new information was obtained. Both questions are still genuinely open; a future session should check whether a working search tool is available before re-attempting, or have a human check TMDb's documentation directly, rather than assuming this hasn't been tried.
- No real `VITE_TMDB_API_KEY` value exists in `.env` yet (none was available, and fabricating one is disallowed). Every `fetchStreamingProviders` call will fail auth and resolve to `[]` until a human adds a real key.
- Unconfirmed: TMDb's provider data may carry a JustWatch attribution requirement for UI display. Not actioned this pass (no CSS/UI change authorized beyond what's shipped) — a human should confirm and decide separately.
- **Security:** `buildTagOptionsHtml()` in `src/watchlist.js` (the tag-filter `<select>`, `decisions/decision-006.md`) interpolates user-typed tag text into `<option value="${tag}">${tag}</option>` with no escaping — a tag like `foo" onmouseover="alert(1)` creates a live attribute-breakout, an actual stored XSS, not theoretical. Found 2026-11-29 during review of the tag-autocomplete PR (`decisions/decision-011.md`), which added proper `escapeHtml()` use to a sibling function on the same data but didn't touch this pre-existing one. Deliberately logged as a follow-up rather than fixed in that PR (human's call, to keep that PR's scope to the autocomplete feature) — needs its own fix: escape `tag` the same way `buildTagDatalistOptionsHtml()` and `generateTagChipHtml()` already do.

## Known limitation, accepted

None currently.

## Superseded by this entry

- `docs/continuity-notes.md` (2026-09-21, Activation Exercise notes) lists "add watched-status filter" as remaining work — that shipped. That file is a dated historical snapshot of the Activation Exercise and is left as-is; this entry is the current source of truth for project state.
