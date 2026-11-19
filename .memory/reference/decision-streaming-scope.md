---
classification: internal
project: proj-watchlist
doc_type: decision
---

# Decision: Streaming Provider Scope

The streaming-providers feature lists subscription and ad-supported viewing options only. Rent/buy-only listings are explicitly out of scope for this pass — a title available only to rent or purchase is treated the same as having no current provider.

Provider data assumes a single default region. There is no region or locale selection yet; a future pass would need to decide how region selection interacts with the provider list before this assumption can be relaxed.

A title with no matching provider data is treated as "no providers," not as an error — the card shows "Not currently available to stream" rather than surfacing a fetch failure to the user.
