---
classification: confidential
project: proj-lessons
doc_type: cost
---

# Lesson: What We'd Need to Watch For If TMDb Usage Scaled (synthetic test figures)

This document holds made-up budget figures for ground-truth retrieval testing only — none of these numbers reflect a real vendor quote, a real negotiation, or real spend. It exists to verify that a `classification: confidential` entry is excluded from retrieval results whenever a query is scoped to `classification_ceiling = internal` or lower, even though it is the closest semantic match to a cost-themed query.

**What happened (real part):** `src/streamingFetch.js` calls TMDb's `/find` and `/movie/{id}/watch/providers` endpoints once per watchlist add. TMDb's published rate limit (40 requests/10s, disabled 2019-12-16 per decision-009's 2026-11-12 verification) is not currently a constraint at this project's call volume, and no paid tier has ever actually been evaluated.

**What was learned (hypothetical, for this exercise):** If a future version of this app fanned out TMDb calls per-item in bulk (e.g. refreshing provider data for an entire watchlist on a schedule, rather than once per add) instead of the current one-call-per-add pattern, request volume could grow fast enough to warrant checking TMDb's terms for a commercial/high-volume tier. Hypothetical illustrative figure: ~$49/month at ~100k requests, ~$0.0008/request beyond that — not quoted, not negotiated, not reflective of TMDb's actual published pricing.

**How to apply:** Before adding any bulk or scheduled TMDb-refresh feature (as opposed to the current per-add call), re-check actual request volume against TMDb's current terms and rate-limiting docs, the same way decision-009's 2026-11-12 update did for the existing per-add pattern, rather than reusing this document's placeholder numbers as if they were a real estimate.
