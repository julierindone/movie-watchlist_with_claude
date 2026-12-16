# TMDb API Implementation Notes

Last updated: 2026-12-16

Prep document for a later task that will change how `src/streamingFetch.js` calls TMDb. This pass does not modify `src/streamingFetch.js`, `src/streamingFetch.test.js`, or any `.memory/reference/*.md` file.

## Endpoint & auth summary (confirmed facts, restated from code/decision history)

### Endpoints

- `GET /find/{imdbID}?external_source=imdb_id&api_key={key}` — resolves an IMDb ID to a TMDb movie or TV id.
  - Source: `src/streamingFetch.js` (`findTmdbId()`), `.memory/project/decisions/decision-009.md`, `.memory/project/decisions/decision-010.md`. Date checked: 2026-11-11 (research pass). Confidence: moderate — the endpoint path itself was not independently re-verified against TMDb's live documentation; only rate-limit and key-approval process were separately re-checked on 2026-11-12 (see below).
- `GET /movie/{id}/watch/providers?api_key={key}` and `GET /tv/{id}/watch/providers?api_key={key}` — fetches current watch-provider data for a resolved TMDb id, routed by media type.
  - Source/date/confidence: same as above.

### Auth

- `api_key` is passed as a URL query parameter, not as an `Authorization: Bearer` header, on TMDb's free tier. This matches the existing `VITE_OMDB_API_KEY` query-param pattern already used elsewhere in this project.
  - Source: `src/streamingFetch.js`, `.memory/project/decisions/decision-009.md`. Date checked: 2026-11-11. Confidence: moderate (same unverified-training-knowledge caveat noted in decision-009; TMDb's getting-started docs were checked live on 2026-11-12, but that check confirmed the self-serve key-signup process, not specifically the query-param-vs-bearer-header auth style).

### Response shape

- Watch-provider responses are shaped `results.<REGION>.flatrate`, an array of provider objects (each carrying at least a `provider_name` field, per this project's code's usage).
  - Source: `src/streamingFetch.js` (`fetchWatchProviders()`), `.memory/project/decisions/decision-009.md`. Date checked: 2026-11-11. Confidence: moderate.
  - Note: `fetchWatchProviders()` currently reads only `results.<REGION>.flatrate` — rent/buy/ads tiers are deliberately excluded per the PRD's Decision Events. TMDb's response may include additional sibling keys alongside `.flatrate` (e.g. an `.ads` array) — but that is NOT confirmed by this doc's cited sources: neither `src/streamingFetch.js` nor `decision-009.md` mentions `.ads` anywhere. Treat any such key as unverified general TMDb API knowledge, not a restated project fact, until it is independently checked.

### `findTmdbId()` media-type handling

- `findTmdbId()` in `src/streamingFetch.js` checks `data.movie_results` first, falling back to `data.tv_results` if empty, and returns `{ id, mediaType }` (`'movie'` or `'tv'`) so the caller routes to the matching `/movie/` or `/tv/` watch-providers endpoint.
  - Source: `src/streamingFetch.js`, `.memory/project/decisions/decision-010.md`. Date checked: 2026-11-12 (bug-fix pass). Confidence: high — this is this project's own shipped, tested code behavior, not an external claim about TMDb's API.

## Rate limit (current, as of research date)

**NEEDS RESEARCH.** Do not treat any statement below as current without a researcher confirming it against TMDb's live rate-limiting documentation.

Prior finding on file (`.memory/project/decisions/decision-009.md`, checked 2026-11-12): TMDb's hard-coded limit of 40 requests per 10 seconds was disabled on 2019-12-16; as of that 2026-11-12 check, TMDb's rate-limiting docs stated only informal guidance of "somewhere in the 40 requests per second range," explicitly noting this "could change at any time." This pass does not confirm whether that finding still holds as of today (2026-12-16).

Open research question (Q1): What is TMDb API v3's current documented rate-limit policy for free-tier keys? Confirm whether the 2026-11-12 decision-009 finding (no hard cap since 2019-12-16; informal ~40 requests/second guidance; "could change at any time") still holds today by checking TMDb's current live rate-limiting documentation.

**Research attempt this task (2026-12-16):** A Researcher pass was attempted via `web_search` for this question. The tool was confirmed non-functional this session — it returned an identical canned, unrelated answer (about CSV field-escaping per RFC 4180) for this query, for the cost-tier query below, and for a deliberately unrelated control query ("What is the capital of France?"), with only the echoed question text differing. The Researcher correctly declined to substitute an answer from its own training knowledge instead. No new information was obtained; this question remains genuinely open pending either a working search tool or a human checking TMDb's documentation directly.

- Source: none yet — placeholder, pending researcher pass. Date checked: not checked this pass. Confidence: none (unverified).

## Cost tier (current, as of research date)

**NEEDS RESEARCH.** Do not treat any statement below as current without a researcher confirming it.

No prior finding in this project's memory establishes whether TMDb currently offers a paid/metered tier distinct from its free tier.

Open research question (Q2): Does TMDb currently offer a paid/metered API tier distinct from the free tier, and if so what differentiates them (volume, endpoints, SLA, price)?

**Research attempt this task (2026-12-16):** A Researcher pass was attempted via `web_search` for this question. The tool was confirmed non-functional this session — it returned an identical canned, unrelated answer (about CSV field-escaping per RFC 4180) for this query, for the rate-limit query above, and for a deliberately unrelated control query ("What is the capital of France?"), with only the echoed question text differing. The Researcher correctly declined to substitute an answer from its own training knowledge instead. No new information was obtained; this question remains genuinely open pending either a working search tool or a human checking TMDb's documentation directly.

- Source: none yet — placeholder, pending researcher pass. Date checked: not checked this pass. Confidence: none (unverified).

## Status

This document is documentation/prep only for this pass (HO-07). No change was made to `src/streamingFetch.js`'s API-call behavior. A Researcher pass was attempted for Q1 and Q2 this task but its `web_search` tool was non-functional (see notes above), so both NEEDS RESEARCH sections remain unfilled. Once a working search tool or a human directly checking TMDb's documentation supplies real findings for Q1 and Q2, the two NEEDS RESEARCH sections above should be filled in (with source, date checked, and confidence per fact) before any later task changes how `src/streamingFetch.js` calls TMDb.
