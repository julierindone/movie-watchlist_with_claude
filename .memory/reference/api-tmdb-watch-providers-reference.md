---
classification: internal
project: proj-watchlist
doc_type: reference
---

# Reference: TMDb Watch-Providers Endpoint

Endpoint: `GET /movie/{id}/watch/providers` (and `/tv/{id}/watch/providers` for series, selected by `mediaType`).

Auth: API key passed as a query parameter (`api_key`), not a bearer header, on the free tier used here.

Rate limit: no hard documented cap on the free tier at time of integration, but TMDb asks clients to stay reasonable; the fetch helper does not currently implement client-side throttling or caching.

Response shape (abbreviated): a `results` object keyed by two-letter country code, each containing `flatrate` (subscription), `ads` (ad-supported), `rent`, and `buy` arrays of provider objects. Only `flatrate` and `ads` entries are read by `streamingFetch.js`; `rent`/`buy` are ignored per the streaming-scope decision.

For TV/miniseries titles, `findTmdbId()` must also check `tv_results` (not just `movie_results`) when resolving an IMDb ID to a TMDb ID, or series titles resolve to an empty provider list.
