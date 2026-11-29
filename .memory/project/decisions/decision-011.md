# Decision 011 - Tag Autocomplete via Shared `<datalist>`, Independent Guards in `populateTagFilterOptions()`

**Date:** 2026-11-29
**Review by:** 2027-02-27
**Status:** Active

**Decision:** Tag-entry autocomplete (PRD v1.3.0) is implemented as a single,
static `<datalist id="tag-datalist">` in `watchlist.html`, placed inside
`#filter-wrapper` (outside `#main-wrapper`) so it survives
`generateWatchlistHtml()`'s full re-renders, and wired to every per-card
`.tag-input` via `list="tag-datalist"` in `src/render.js`'s
`generateTagsHtml()`. Its `<option>` list is rebuilt by a new
`buildTagDatalistOptionsHtml()` helper, called from the existing
`populateTagFilterOptions()` in `src/watchlist.js` rather than a new call
site, reusing the existing private `getAvailableTags()`. Options are
escaped via `escapeHtml()` from `src/helpers.js` (a new cross-module use in
this file, consistent with `src/render.js`'s existing tag-chip escaping).

As part of this, `populateTagFilterOptions()` changed from one shared
early-return guard (`if (!filterSelect) return;`, which skipped all further
work, including what is now the datalist update) to two independent guards:
`availableTags` is computed once up front, then the `#tag-filter-select`
update and the `#tag-datalist` update each run only if their own element is
present. This means a page/scenario missing one of the two elements no
longer blocks the other from updating — a behavior change from the original
single-guard function.

**Rationale:** A native `<datalist>` gives free browser-level autocomplete
with no new JS event wiring, matching this project's vanilla-JS-only
convention. Extending the existing `populateTagFilterOptions()` (rather than
adding a second call site) keeps the "refresh tag UI" responsibility in one
place, since it's already called at every point tags can change (icon
click, add tag, remove tag). Independent guards were necessary once there
were two unrelated optional DOM targets in one function; keeping the old
single early-return would have made the datalist silently stop updating on
any page where `#tag-filter-select` is absent, which is not the desired
behavior described in the plan ("no-op if the datalist element isn't
present" — implying its own guard, not a shared one).

**Alternatives rejected:** A second, separate function
(`populateTagDatalistOptions()`) with its own call sites was considered but
rejected per the plan's explicit instruction not to add a new call site, and
because it would duplicate the `getAvailableTags()` call and drift from
`populateTagFilterOptions()`'s fallback/validation logic over time.

**Depends on:** `src/helpers.js`'s `escapeHtml()` (decision-005) — handles
`&`, `<`, `>`, `"` but not an unquoted attribute value, which is why the
datalist `<option value="...">` is double-quoted. The two test files'
`./helpers.js` mocks (decision-005's note) were not affected: `render.test.js`
already lists `escapeHtml` explicitly, and `watchlist.test.js`'s second,
later `./helpers.js` mock (used by the `populateTagFilterOptions` tests)
spreads the real module via `importOriginal`, so no mock update was needed
for the new `escapeHtml` import there.
