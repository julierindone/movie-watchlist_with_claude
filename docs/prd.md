# Product Requirements Document
version: 1.3.0

## Description
When typing in a tag-entry input on a watchlist card, suggest tags already used elsewhere in the watchlist (e.g. "Mike Flanagan"), so the user isn't retyping the same tag from scratch on every item.

## Trigger
A developer invokes the orchestrator with this PRD. The workflow is initiated manually; there is no automated hook.

## Actions
1. Read `src/watchlist.js` (`getUniqueTags()`-style helper already used to build the tag-filter dropdown, `handleAddTag`) and `src/render.js` (`generateTagsHtml`, the existing `<input class="tag-input">` markup) to understand the existing tag conventions before changing anything.
2. Render one shared `<datalist>` of all unique tags currently in the watchlist (reusing the existing helper that already computes this for the tag-filter dropdown — do not duplicate that logic), and wire each per-card tag `<input>`'s `list` attribute to it via `id`.
3. The datalist must be rebuilt whenever the set of tags in the watchlist changes (a tag added or removed), the same way the tag-filter dropdown is already rebuilt today — reuse that existing refresh call site rather than adding a second one.
4. This is native-browser autocomplete (`<datalist>`/`list`), not a custom dropdown widget — matching this project's existing preference for native controls (the user-rating `<select>`, the tag-filter `<select>`). No new library.

## Decision Events
- Suggestions are scoped to tags that exist anywhere in the current watchlist, not scoped per-movie or per-genre.
- Selecting a suggestion does not auto-submit the tag; the existing "add" button/flow is unchanged — the datalist only fills the input's text.

## Non-goals / Future plans
- No fuzzy/typo-tolerant matching beyond what the browser's native `<datalist>` filtering already provides.
- No tag rename/merge tooling (e.g. fixing "mike flanagan" vs "Mike Flanagan" as separate tags) — out of scope for this pass.

## Acceptance Criteria
- Typing in any tag-entry input on a watchlist card shows a native suggestion list of tags already used elsewhere in the watchlist.
- Adding a brand-new tag (not in any existing item) still works exactly as before.
- The suggestion list reflects a newly-added tag the next time any tag input is focused (not necessarily live mid-keystroke across other open cards).
- Existing tests continue to pass, and new tests cover the datalist being populated from existing tags and updating after a tag is added.
