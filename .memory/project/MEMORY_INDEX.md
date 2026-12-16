# Project Memory Index

Last updated: 2026-12-16
Maintained by: Julie Rindone

## Active entries

- `current-state.md` — What's shipped, what's deliberately deferred, and the open questions blocking related work. Rewritten in place as state changes — no review date, check it every session.

- `decisions/decision-001.md` — Records the decision to store watched status as a boolean field on each movie object rather than in a separate watched-items array. Recorded 2026-09-22. Review by 2026-12-21.

- `decisions/decision-002.md` — Records the decision to colocate test files with the source files they cover (`fileName.test.js` next to `fileName.js` in `src/`) rather than in a separate `/tests` directory. Recorded 2026-09-23. Review by 2026-12-22.

- `decisions/decision-003.md` — Records the decision to give every watchlist item a free-text `notes` field, rendered on all watchlist cards rather than only on watched ones. Recorded 2026-09-25. Review by 2026-12-24.

- `decisions/decision-004.md` — Records the decision to persist a note on blur via a delegated `focusout` listener (not `blur`, which does not bubble), with no re-render after saving. Recorded 2026-09-25. Review by 2026-12-24.

- `decisions/decision-005.md` — Records the decision to escape user-typed text through `escapeHtml()` in `src/helpers.js` before any `innerHTML` interpolation, while API-sourced fields stay unescaped. Recorded 2026-09-25. Review by 2026-12-24.

- `decisions/decision-006.md` — Records the decision to enter tags as removable chips and filter them via a single-select dropdown that AND-chains into the existing genre/watched-status filters, rather than a comma-separated input or multi-select. Recorded 2026-09-29. Review by 2026-12-28.

- `decisions/decision-007.md` — Records the decision to backfill missing `notes`/`tags` onto legacy watchlist items in `initLocalStorageWatchlist()` and persist immediately, rather than relying solely on read-site `??` fallbacks. The test conflict this created was resolved 2026-10-19 by updating the test's expected fixture. Recorded 2026-09-29. Review by 2026-12-28.

- `decisions/decision-008.md` — Records the decision to track which user-rating dropdown is open via the DOM's `hidden` attribute (no JS "currently open" variable), with a native `<select>` for the 1-10/remove-rating control. Recorded 2026-10-19. Review by 2027-01-17.

- `decisions/decision-009.md` — Records the streaming-provider field shape (array of plain provider-name strings, colocated/backfilled like `tags`), the filter/render wiring, and the TMDb fetch (`src/streamingFetch.js`, `VITE_TMDB_API_KEY`). Also records a post-review fix: the provider fetch call was moved out of `processWatchlistAdd()` into a single unconditional call site in `handleWatchlistIconClick()`, because the old wiring skipped fetching providers entirely on the exact-search add path (`movie.genre` already set). Provider choice is based on moderate-confidence research (search tool was non-functional), not confirmed TMDb docs — flags a human spot-check, a real API key still needed in `.env`, and an unconfirmed JustWatch-attribution requirement as open follow-ups. Recorded 2026-11-10, updated 2026-11-11 (twice). Review by 2027-02-08.

- `decisions/decision-010.md` — Records the fix for TV/miniseries titles resolving to `[]`: `findTmdbId()` also checks `tv_results` and returns `{ id, mediaType }`; `fetchWatchProviders()` uses `mediaType` to hit `/movie/` or `/tv/` accordingly. Recorded 2026-11-12. Review by 2027-02-10.

- `decisions/decision-011.md` — Records native tag-autocomplete (PRD v1.3.0): a single static `<datalist id="tag-datalist">` in `watchlist.html` outside `#main-wrapper`, wired via `list="tag-datalist"` on each card's `.tag-input` (`src/render.js`), rebuilt by a new `buildTagDatalistOptionsHtml()` reusing `getAvailableTags()` inside the existing `populateTagFilterOptions()` (no new call site). Also records that `populateTagFilterOptions()`'s single shared early-return guard became two independent per-element guards (`#tag-filter-select` and `#tag-datalist`), a behavior change future work on that function should know about. Recorded 2026-11-29. Review by 2027-02-27.

- `decisions/decision-012.md` — Records the watchlist-removal confirmation dialog: a new `confirmRemoveFromWatchlist(movieTitle)` in `src/helpers.js` (resolves `true`/`false` from a `<dialog>`'s own non-bubbling `close` event — including the native Escape-key default `returnValue` of `''`, and `false`/fail-closed via a `.catch()` if `showModal()` itself throws — or `true` if the dialog is missing), an identical `<dialog id="remove-confirm-dialog" aria-describedby="remove-confirm-message">` outside `#main-wrapper` on both `watchlist.html` and `index.html`, `handleWatchlistIconClick()` in `src/watchlist.js` now `await`s confirmation before calling `removeFromWatchlist()` (any non-confirmation is a full no-op), and a new data-modification log line added to `removeFromWatchlist()`. Across three passes (initial pass flagging then resolving the `src/watchlist.test.js` truncation gap, then a `reviewer_strict` fix-loop pass fixing two Warning-level findings — missing Escape-key test coverage, and no failure handling around `showModal()`'s `InvalidStateError`, fixed via `.catch()` rather than a literal `try/catch` since a synchronous executor throw auto-rejects a `Promise` rather than propagating out — plus two of three non-blocking Suggestions), the test file reached 126 total `it()` blocks. One Suggestion (duplicated `<dialog>` markup across the two HTML files) is left as documented, unfixed debt: this project has no templating/build step to deduplicate static HTML across pages. No other gaps remain. Recorded 2026-12-16, updated 2026-12-16 (twice).

- `feedback_test_runner_escalation.md` — When the Tester hits the placeholder `test_runner` tool, run real vitest myself and present one combined confirmation ask, not a multi-step back-and-forth; human checkpoint itself stays. Recorded 2026-12-07.

- `../knowledge/coding-standards.md` — Coding standards for this project. Human-maintained, read-only. Last reviewed 2026-09-23.

- `../knowledge/project-conventions.md` — Architectural conventions (boolean-field-not-array, vanilla JS only, CSS consent rule, test-writer reminder). Human-maintained, read-only. Last reviewed 2026-09-24.

## Archived entries

(none yet)

## Pruning schedule

- Workflow-scoped entries: archived when the branch merges to main
- Project-scoped entries: reviewed every 90 days
