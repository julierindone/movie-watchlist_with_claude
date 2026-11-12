# Decision 009 - Streaming Provider Field Shape, Provider Choice, and Fetch Wiring

**Date:** 2026-11-10 (field shape); updated 2026-11-11 (provider choice + fetch wiring); updated 2026-11-11 (fetch call-site fix, same day, after review)
**Review by:** 2027-02-08
**Status:** Active — field shape, filter, render, and fetch all shipped. One follow-up item open (see "Unresolved follow-up" below); it does not block the feature from functioning.

**Decision (field shape, 2026-11-10):** Added a `streamingProviders` field to the movie
object (default `[]`), colocated with `watched`/`notes`/`tags`/`userRating` in
`src/normalize.js`, and backfilled the same way via
`backfillLegacyWatchlistFields()` in `src/watchlist.js` (`== null` -> `[]`,
same pattern as `notes`/`tags`). Each entry in the array is a plain
provider-name string (e.g. `"Netflix"`), the same shape as `tags`, not an
object.

A two-value "streaming available" filter
(`getStoredStreamingFilter()`/`handleStreamingFilterChange()`, storage key
`watchlistStreamingFilter`, values `'all'`/`'available'`) mirrors
`getStoredWatchedFilter`/`handleWatchedFilterChange` exactly, and
`getFilteredWatchlistArray()` narrows to movies where
`(movie.streamingProviders ?? []).length > 0` when active.
`src/render.js` renders a `.streaming-providers` div per card: one
`.tag-chip`-styled badge per provider, or the literal text "Not currently
available to stream." when the array is empty.

**Decision (provider choice + fetch wiring, 2026-11-11):** Chose **TMDb's
watch-providers endpoint** as the data source. Implemented in
`src/streamingFetch.js`, exporting `fetchStreamingProviders(imdbID)`, which:
1. Calls `GET /find/{imdbID}?external_source=imdb_id&api_key=...` to resolve
   the IMDb ID to a TMDb movie ID.
2. Calls `GET /movie/{tmdbId}/watch/providers?api_key=...` and reads
   `results.US.flatrate`, mapping each entry to its `provider_name`.
3. Normalizes every failure mode (network error/rejection, non-ok response
   at either step, no TMDb match, no `US` region data, no `flatrate` array)
   into a resolved `[]` — the function never throws or rejects. Rent/buy-only
   listings (e.g. `results.US.rent`) are deliberately excluded per the PRD's
   Decision Events.

The API key is read as `import.meta.env.VITE_TMDB_API_KEY`, matching the
`VITE_OMDB_API_KEY` pattern in `src/fetch.js` exactly. `.env.example` now
lists `VITE_TMDB_API_KEY=your_key_here`.

**Fix (fetch call-site, 2026-11-11, post-review):** The initial wiring called
`fetchStreamingProviders()` only inside `processWatchlistAdd()` in
`src/watchlist.js`, which `handleWatchlistIconClick()` only invokes when
`!movie.genre`. Since `src/fetch.js`'s `fetchExact()` (OMDb `?t=` exact-title
lookup, used by the dominant "search → single match → add" flow) already
returns `Genre` in its raw payload, `movie.genre` was already truthy for
exact-search adds, so `processWatchlistAdd()` — and the provider fetch inside
it — was skipped entirely for that path. Every movie added via exact search
was permanently stuck with `streamingProviders: []` (the `createMovieObject`
default), showing "Not currently available to stream." even with a working
API key. **Fixed** by moving the `fetchStreamingProviders()` call out of
`processWatchlistAdd()` and into `handleWatchlistIconClick()` itself, as a
single unconditional call that runs for every add (fuzzy-search path via
`processWatchlistAdd()`, and exact-search path where `movie.genre` is already
set), right before `addToWatchList()`:
```js
else {
	if (!movie.genre) {
		movie = await processWatchlistAdd(movie, detailsDiv);
	}
	if (movie != null) {
		movie.streamingProviders = await fetchStreamingProviders(movie.imdbID);
		addToWatchList(movie, detailsDiv);
	}
}
```
`processWatchlistAdd()` no longer sets `streamingProviders` itself — there is
now exactly one call site, so there's no risk of double-fetching. Regression
tests covering both paths (`'fetches and attaches streaming providers when
adding a movie via the exact-search path (genre already present)'` and the
fuzzy-search equivalent) were added to `src/watchlist.test.js`, which now also
mocks `./streamingFetch.js` directly.

**Important caveat on confidence level:** This provider choice and the
`/find` → `/movie/{id}/watch-providers` request shape come from a
researcher pass whose web-search tool was non-functional for this query —
it returned a canned, unrelated result regardless of query. The researcher's
answer is therefore **the researcher's trained/recollected knowledge of
TMDb's API, explicitly flagged moderate-confidence, not independently
verified against TMDb's live current documentation.** The endpoint paths,
the `api_key` query-param auth style, and the `results.<REGION>.flatrate`
response shape should all be treated as "probably right as of training
data" rather than confirmed-current-as-of-2026-11. The code is written
defensively specifically because of this: any shape mismatch, auth
rejection, or rate-limit response (e.g. a 429) is caught by the same
"normalize to `[]`" path as a genuine no-match, so a wrong assumption here
degrades to "no providers shown" rather than a thrown error or a crash.
**A human should spot-check the actual TMDb API response shape against
current TMDb documentation before relying on this in production**, and
correct `src/streamingFetch.js` if the real shape differs.

**Unresolved follow-up (not actioned this pass):** The same low-confidence
research flagged that TMDb's watch-provider data is licensed from
JustWatch, and that JustWatch's terms have historically required a
JustWatch attribution/logo wherever this data is displayed in a UI. This is
unconfirmed (same non-functional-search caveat as above) and was explicitly
out of scope to action this pass — no CSS/UI changes were authorized beyond
what's already shipped (badge markup/filter). **A human needs to verify
TMDb's current attribution requirements and decide whether/how to add
attribution to the `.streaming-providers` badge row** before this feature
is considered fully compliant with TMDb's terms of use.

**Update (rate-limit/auth verification, 2026-11-12):** A human-driven check
against TMDb's actual live documentation (the researcher's tool still can't
search) confirms the following, closing the PRD's "document current
auth/rate-limit constraints" acceptance criterion:
- **Rate limit:** TMDb's hard-coded limit of 40 requests per 10 seconds was
  disabled on 2019-12-16. TMDb's current rate-limiting docs
  (developer.themoviedb.org/docs/rate-limiting, checked 2026-11-12) state
  only that upper limits exist "somewhere in the 40 requests per second
  range" and that this "could change at any time" — callers are expected to
  respect any `429` response rather than rely on a fixed published number.
  `src/streamingFetch.js` already does this (a non-ok response, including
  429, resolves to `[]` rather than throwing), so no code change was needed.
- **Auth / key approval:** No approval wait. Per TMDb's getting-started docs
  (developer.themoviedb.org/docs/getting-started, checked 2026-11-12), a key
  is self-serve from the account settings page after agreeing to TMDb's
  terms of use — confirmed in practice when Julie's own key worked
  immediately.

**Still open / needs a human:** A real `VITE_TMDB_API_KEY` value has not
been added to `.env` (no real key was available, and the plan explicitly
forbids fabricating one). `.env`'s existing `VITE_OMDB_API_KEY` entry holds
a real-looking key rather than a placeholder, so the "empty/placeholder
matches existing pattern" fallback didn't apply either — `.env` was left
untouched. **A human must obtain a TMDb API key and add
`VITE_TMDB_API_KEY=<real key>` to `.env` before this feature will return
real provider data end-to-end.** Until then, every `fetchStreamingProviders`
call will fail auth and resolve to `[]`, same functioning-but-empty interim
state as before this pass.

**Rationale:** Keeps the field/backfill/filter/render layers (shipped
2026-11-10) wired to a real data source matching the existing
`import.meta.env`/OMDb-style auth pattern, per
`project-conventions.md`/`decisions/decision-001.md`/`decisions/decision-007.md`,
while treating the unverified research as unverified rather than fact.

**Alternatives rejected:** Watchmode and JustWatch direct APIs were not
chosen — per the researcher, neither has as clearly self-serve/near-instant
a signup flow as TMDb for this project's single-API-key pattern. This was
also moderate-confidence research, not independently verified.

**Depends on:** `src/normalize.test.js`'s `tags/userRating/streamingProviders
defaults` test, `src/watchlist.test.js`'s `initLocalStorageWatchlist`
"loads an existing, valid watchlist..." test (both already expect
`streamingProviders: []` in fixtures), and `src/streamingFetch.test.js`
(now including a rent-only/no-flatrate-key case). `src/watchlist.test.js`'s
`'streaming provider fetch wiring'` describe block is the regression
coverage for the exact-search-path bug described above.

**Next step:** A human verifies the TMDb request/response shape and
attribution requirement against current TMDb documentation, obtains and
adds a real `VITE_TMDB_API_KEY` to `.env`, and decides on any attribution
UI change (a separate CSS-consent decision).
