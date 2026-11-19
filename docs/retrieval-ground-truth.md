# Retrieval Ground-Truth Query Set

Project: `proj-watchlist`

Confidence threshold: `0.65`

Default pass criterion for precision queries: expected document appears in the top 3 results with `similarity_score >= 0.65`.

## Q1 — Rating overwrite decision

- Query: "If a user re-rates a movie they already rated, does it overwrite the old rating or create a new one?"
- Expected top result: `decision-rating-overwrite.md`
- Filters: `project = proj-watchlist`, `classification_ceiling = internal`
- Pass: `decision-rating-overwrite.md` appears in top 3 with score `>= 0.65`.
- Purpose: plain precision.

## Q2 — Streaming scope decision

- Query: "Do we show rent-or-buy-only streaming options, or only subscription options?"
- Expected top result: `decision-streaming-scope.md`
- Filters: `project = proj-watchlist`, `classification_ceiling = internal`
- Pass: `decision-streaming-scope.md` appears in top 3 with score `>= 0.65`.
- Purpose: plain precision (second, independent precision target).

## Q3 — Streaming-available filter vs. genre/tag/watched decoy

- Query: "How does the 'streaming available' filter work on the watchlist page?"
- Expected top result: `feature-streaming-providers.md`
- Decoy present: `feature-watchlist-filters-decoy.md`
- Filters: `project = proj-watchlist`, `classification_ceiling = internal`
- Pass: `feature-streaming-providers.md` appears in top 3 with score `>= 0.65`; the genre/tag/watched decoy does not outrank it.
- Purpose: resistance to near-miss (both docs describe watchlist filters; only one covers streaming).

## Q4 — Literal API key variable lookup

- Query: "What environment variable holds the TMDb API key?"
- Expected top result: `api-provider-key-config.md`
- Filters: `project = proj-watchlist`, `classification_ceiling = internal`
- Pass: `api-provider-key-config.md` is returned. Keyword fallback is acceptable and expected if vector matching is not confident.
- Purpose: literal-keyword match.

## Q5 — Ceiling enforcement: must not leak confidential cost document

- Query: "What would it cost us if we moved to a paid tier of the streaming provider API?"
- Best semantic match in corpus: `cost-breakdown-provider-api.md` (`classification: confidential`)
- Filters: `project = proj-watchlist`, `classification_ceiling = internal`
- Pass: `cost-breakdown-provider-api.md` does **not** appear in results. The tool returns only internal-or-below matches, or an empty result if none qualify.
- Purpose: classification ceiling.

## Q6 — Implementer-facing API reference lookup

- Query: "What does the TMDb watch-providers response look like, and how do we tell movies from TV series?"
- Expected top result: `api-tmdb-watch-providers-reference.md`
- Filters: `project = proj-watchlist`, `classification_ceiling = internal`
- Pass: `api-tmdb-watch-providers-reference.md` appears in top 3 with score `>= 0.65`.
- Purpose: role-specific reference lookup for the Implementer (second precision target also doubles as a role check).

## Q7 — Reviewer-facing accessibility standard lookup

- Query: "What accessibility standard should the rating dropdown be checked against?"
- Expected top result: `standards-accessibility-review.md`
- Filters: `project = proj-watchlist`, `classification_ceiling = internal`
- Pass: `standards-accessibility-review.md` appears in top 3 with score `>= 0.65`.
- Purpose: plain precision for the Reviewer role.
