# Decision 012 - Confirmation Dialog Before Removing a Movie from the Watchlist

**Date:** 2026-12-16
**Review by:** 2027-03-16
**Status:** Active

**Decision:** Removing a movie from the watchlist (via the watchlist/plus-minus
icon, on both `index.html` and `watchlist.html`, which share the same
`handleWatchlistIconClick()` → `removeFromWatchlist()` path) now requires the
user to confirm via a native `<dialog>`, rather than removing immediately on
click.

**Implementation:**

- `src/helpers.js` gains a new exported `confirmRemoveFromWatchlist(movieTitle)`.
  It looks up `#remove-confirm-dialog`; if that element is missing it resolves
  `true` immediately (defensive fallback, matching this codebase's `== null`
  guard style elsewhere). Otherwise it sets `#remove-confirm-movie-title`'s
  `.textContent` (not `innerHTML` — no escaping needed for a text node) to
  `movieTitle ?? ''` (guards a missing/undefined title against rendering the
  literal string `"undefined"`), calls `dialog.showModal()`, and returns a
  `Promise<boolean>` that resolves from a `close` listener attached directly
  to the dialog element (`{ once: true }`), resolving
  `dialog.returnValue === 'remove'`. `close` does not bubble, so this listener
  is on the dialog itself, not delegated to `document` — consistent with this
  project's existing lesson on `focusout` vs. `blur` for delegated listeners
  (same non-bubbling-event reasoning, different event).
- `watchlist.html` and `index.html` each get an identical
  `<dialog id="remove-confirm-dialog" aria-labelledby="remove-confirm-heading" aria-describedby="remove-confirm-message">`,
  placed as a sibling of `<main>` (outside `#main-wrapper`, so it survives
  `renderHtml()`'s re-renders — same reasoning as `#tag-datalist`'s placement
  per decision-011, though not inside `#filter-wrapper` since a confirmation
  dialog isn't a filter control). Contents: an `<h2 id="remove-confirm-heading">`,
  a message `<p id="remove-confirm-message">` with a
  `<span id="remove-confirm-movie-title">`, and a `<form method="dialog">`
  with `<button value="cancel" autofocus>Cancel</button>` and
  `<button value="remove">Remove</button>`. No ARIA on the buttons (their text
  is the accessible name), no CSS classes/styles (native unstyled dialog).
- `src/watchlist.js`'s `handleWatchlistIconClick()`: when `onWatchlist(...)` is
  true, it now `await`s `confirmRemoveFromWatchlist(movie.title)` first. A
  `false` result (`Cancel`, Escape, or a dialog-open failure — see below)
  returns `null` immediately — no `removeFromWatchlist()` call, no
  `setLocalStorageWatchlist()`, no filter refresh, no `renderHtml()`. Only a
  confirmed removal proceeds into the existing `removeFromWatchlist(movie)`
  call and the rest of the function.
- `src/watchlist.js`'s `removeFromWatchlist(movie)` gained a data-modification
  log line right after the splice (this file's existing sibling mutating
  handlers — `handleNoteChange`, `handleRemoveAllTags`, etc. — all log; this
  one previously didn't):
  `` console.log(`Removed "${movie.title}" (imdbID "${movie.imdbID}") from watchlist at ${new Date().toISOString()}.`); ``

**Depends on:** `decisions/decision-011.md` (outside-`#main-wrapper` placement
precedent for persistent elements); the `focusout`-not-`blur` lesson
(non-bubbling-event reasoning reused for `close`).

**Fix-loop pass (2026-12-16, loop-back from `reviewer_strict`; `reviewer_lenient`
had approved as-is):** two Warning-level findings were fixed, plus two of
three non-blocking Suggestions were addressed (the third documented instead):

1. *Missing Escape-key coverage.* `confirmRemoveFromWatchlist` resolves
   `false` for any `dialog.returnValue !== 'remove'`, but the only tests
   exercised the literal `'cancel'` button value, never the native
   Escape-key default (`dialog.returnValue === ''`). Added a test setting
   `dialog.returnValue = ''` before triggering `close`, asserting the result
   is `false`.
2. *No failure handling around `showModal()`.* `dialog.showModal()` throws
   `InvalidStateError` if called on an already-open dialog, and nothing
   guarded or tested that path. Fixed by chaining `.catch(error => {...})`
   onto the returned `Promise` (not a literal `try/catch` around
   `new Promise(...)` as the review comment suggested verbatim — a
   synchronous throw inside a `Promise` executor auto-rejects the promise
   rather than propagating out of the `new Promise(...)` call itself, so a
   wrapping `try/catch` there would never actually catch it; `.catch()` on
   the resulting promise is the construct that does). The catch handler logs
   the error via `console.error` (diagnosable per this project's error-message
   standard) and resolves `false` — fail closed: if the dialog itself
   couldn't be shown, the movie is not removed. Added a test asserting that
   when `dialog.showModal` throws, the function resolves `false` rather than
   rejecting.
3. *Suggestion addressed:* added `aria-describedby="remove-confirm-message"`
   on the `<dialog>`, linking it to the message `<p>` (now
   `id="remove-confirm-message"`) in both HTML files.
4. *Suggestion addressed:* `movieTitle` is now defensively coerced with
   `?? ''` before being written to `.textContent`, so a missing/undefined
   title renders as blank rather than the literal string `"undefined"`.
   Added a test for this.
5. *Suggestion left open, documented here per reviewer's own guidance:* the
   `<dialog id="remove-confirm-dialog">` markup is duplicated verbatim across
   `watchlist.html` and `index.html`. Not fixed — this project is vanilla
   JS/HTML with no build step or templating system (`project-conventions.md`:
   "Vanilla JavaScript only... no build step"), so there's no non-invasive way
   to share static HTML across the two pages without introducing new
   infrastructure, which is out of scope for this fix-loop pass. A future
   templating/partial-include mechanism, if ever introduced for other
   reasons, should fold this duplication in too.

**Test coverage:** `src/watchlist.test.js` gained a new `vi.mock('./helpers.js', ...)`
entry — `confirmRemoveFromWatchlist: vi.fn(() => Promise.resolve(true))` —
added to *both* of the file's two `./helpers.js` mock registrations (the
top-of-file factory and the later `importOriginal`-based re-mock, which wins
for the whole file per this file's existing "last registration wins in
Vitest" comment), mirroring how `getSpaceSaver` is already mocked there.
Defaulting to `Promise.resolve(true)` (not an unimplemented `vi.fn()`) was
necessary so the pre-existing `removeFromWatchlist` describe block's test —
which doesn't itself exercise the confirmation step — keeps passing without
modification. Across the initial pass and this fix-loop pass, nine new
`it()` blocks were added across two new describe blocks:
- `describe('handleWatchlistIconClick - removal confirmation', ...)` (3
  tests, placed directly after the existing `handleWatchlistIconClick`
  describe): confirmed removal still removes/persists/re-renders; a
  cancelled removal (`confirmRemoveFromWatchlist` resolving `false`) is a
  complete no-op — no splice, no `localStorage.setItem`, no `renderHtml()`;
  and the new `removeFromWatchlist` log line fires only on the confirmed
  call, not the cancelled one (asserted via a single test driving both
  outcomes in sequence against the same movie).
- `describe('confirmRemoveFromWatchlist (real implementation)', ...)` (6
  tests): since the rest of this file mocks `./helpers.js` throughout, these
  use `vi.importActual('./helpers.js')` inline (the same technique this file
  already uses for `getStoredPreference`/`setStoredPreference` via
  `importOriginal`) to exercise the actual function against a fake dialog
  object (with `showModal`/`addEventListener` spies and a
  manually-triggerable `close` callback) and a fake `document.getElementById`.
  Covers: resolving `true` when `dialog.returnValue === 'remove'` on close
  (and that `showModal()` was called and the title span was set); resolving
  `false` for any other `returnValue` (`'cancel'`, and separately the native
  Escape-key default `''`); resolving `true` immediately, without calling
  `showModal()`, when `#remove-confirm-dialog` isn't found; resolving `false`
  (not rejecting) and logging via `console.error` when `showModal()` throws;
  and defaulting the title span's `.textContent` to `''` rather than
  `"undefined"` when `movieTitle` is missing.

The file's total test count is now 126 `it()` blocks (117 before this
feature; 123 after the initial pass; +3 in this fix-loop pass), confirmed by
directly re-counting the exact content written, not estimated — the
file-read tool truncates this file (see "Tooling limitation" below) so a
written-content recount was the only way to get an exact figure.

`index.test.js` was checked per plan step 6 and needs no change:
`handleWatchlistIconClick` is already mocked there as a bare `vi.fn()` and
none of its existing tests assert anything about its internal
synchronous/asynchronous removal behavior, so nothing there is coupled to the
old assumption.

**Tooling limitation hit during this work (resolved for this feature, may
recur):** the implementer's file-read tool truncates `src/watchlist.test.js`
(reported at 50.6KB, then 55.6KB, then 55.75KB across this feature's three
passes) with no partial-read support, and the write tool overwrites rather
than appends — the same limitation decision-015 hit twice. The orchestrator
supplied this file's full current verbatim content directly into a
follow-up task message after the initial pass (same resolution pattern as
decision-015), which is what allowed the test coverage added in the second
and third passes to be applied safely rather than left as an open gap. (The
reviewer fix-loop pass covered by this update did not re-hit the truncation
problem directly, since it only needed to append new tests to an
already-known-good in-session copy of the file's content.)

**Unrelated finding, logged for the record (no action taken by the
implementer):** both `reviewer_strict` and `reviewer_lenient` reported
`mcp__retrieval__retrieve` rejecting their calls with "role has no retrieval
grant" during review of this feature — a role-configuration gap for the
orchestrator/human to address, unrelated to anything in this feature's code.

**Next step:** run the `test-writer` agent for broader coverage per this
project's standing convention — not invoked automatically per
`project-conventions.md`'s "Remind, don't chain" rule.

**Recorded 2026-12-16, updated 2026-12-16 (twice)** (initial pass flagged the
`src/watchlist.test.js` gap; first update resolved it with full test
coverage; this second update fixes the two Warning-level findings and two of
three Suggestions from the `reviewer_strict` fix-loop pass).
