# Product Requirements Document
version: 1.1.0

## Description
Show which streaming services currently carry each watchlist title, so users know where to watch it without leaving the page.

## Trigger
A developer invokes `claude "build feature detailed in docs/prd.md"` from the repo root. The workflow is initiated manually; there is no automated hook. The repository folder must be present and accessible in the working directory when the agent is invoked.

## Actions
1. Read fetch.js, normalize.js, watchlist.js, and render.js to understand the existing per-movie field conventions (colocated field on the movie object, backfill for legacy items, OMDb fetch helper pattern).
2. OMDb's API does not return streaming-provider data. Before implementing, determine the current best option for retrieving it — evaluate currently available third-party sources (e.g. TMDb's watch-providers endpoint, Watchmode, JustWatch), including each one's current authentication requirements, free-tier rate limits, and whether a key is obtainable without an approval wait. This choice materially affects feasibility within this exercise, so if genuinely uncertain, raise it as an open question rather than guessing.
3. Add a `streamingProviders` field to the movie object (default `[]`), populated following the same colocated-field/backfill convention as `watched`, `notes`, `tags`, `userRating`.
4. Render a row of provider badges on each watchlist card, in a new `div` with class `streaming-providers`, below the existing tags row.
   - If no providers are currently available for a title, show the text "Not currently available to stream."
5. Add a "streaming available" filter option, alongside the existing genre/tag/watched filters, that narrows the list to movies with at least one current provider.

## Decision Events
- If the chosen provider source requires an API key, document where it's read from (e.g. `import.meta.env`), following the same pattern as `VITE_OMDB_API_KEY`.
- A title with no matching provider data should be treated the same as "no providers," not as an error.
- Provider list reflects subscription/ad-supported options only for this pass; rent/buy-only listings are out of scope.

## Non-goals / Future plans
- No region/locale selection yet — assume a single default region for now.
- Rent/buy pricing display is out of scope for this pass.
- Caching/refresh strategy for stale provider data is not addressed here.

## Acceptance Criteria
- Each watchlist card shows either its current streaming providers or a clear "not currently available" message.
- The data source chosen, and its current auth/rate-limit constraints, are documented in the run summary.
- A working "streaming available" filter narrows the watchlist to titles with at least one provider.
- The filter control is keyboard-accessible.
- Existing tests continue to pass.