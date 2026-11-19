---
classification: internal
project: proj-watchlist
doc_type: feature
---

# Feature: Streaming Provider Badges

Each movie object carries a `streamingProviders` field (default `[]`), populated the same way other colocated fields (`watched`, `notes`, `tags`, `userRating`) are — set on write, backfilled onto legacy items on load.

On the watchlist card, providers render as a row of badges in a `div.streaming-providers`, placed below the existing tags row. If the array is empty, the row instead shows the text "Not currently available to stream" rather than rendering nothing.

Provider data is fetched via `src/streamingFetch.js` against the TMDb watch-providers endpoint. The fetch call sits in a single unconditional call site inside `handleWatchlistIconClick()` — an earlier wiring inside `processWatchlistAdd()` skipped the fetch entirely on the exact-search add path, because `movie.genre` was already set and short-circuited the call.

A "streaming available" filter option sits alongside the existing genre/tag/watched filters and narrows the list to movies with at least one current provider.
