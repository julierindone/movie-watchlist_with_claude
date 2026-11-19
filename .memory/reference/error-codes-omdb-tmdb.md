---
classification: internal
project: proj-watchlist
doc_type: reference
---

# Reference: OMDb / TMDb Error Responses

OMDb (`fetch.js`):
- `Error: "Movie not found!"` — returned in the JSON body with HTTP 200 when the title/IMDb ID has no match. Must be checked explicitly; a failed lookup is not a non-2xx response.
- `Error: "Invalid API key!"` — key is missing, malformed, or revoked. Check `VITE_OMDB_API_KEY` is set.

TMDb (`streamingFetch.js`):
- HTTP 401, body `status_code: 7` — invalid API key.
- HTTP 404, body `status_code: 34` — the resource (movie/TV id) could not be found; distinct from an empty provider list, which is HTTP 200 with no `flatrate`/`ads` entries.
- HTTP 429 — rate limited; not currently expected at this app's call volume, so no retry/backoff is implemented.
