# Decision 010: TV-series support in streaming provider fetch

Recorded 2026-11-12. Review by 2027-02-10.

`findTmdbId()` in `src/streamingFetch.js` now checks `data.tv_results?.[0]` when
`movie_results` is empty, and returns `{ id, mediaType }` (`mediaType` is
`'movie'` or `'tv'`) instead of a bare id, or `null` on no match in either array.
`fetchWatchProviders()` takes `mediaType` and builds `/movie/{id}/watch/providers`
or `/tv/{id}/watch/providers` accordingly. Fixes the bug where TV/miniseries
titles (e.g. "The Fall of the House of Usher") always resolved to `[]`. All
failure branches still normalize to `[]`; outer try/catch still guarantees no
throw. Only `src/streamingFetch.js` and `src/streamingFetch.test.js` changed.
