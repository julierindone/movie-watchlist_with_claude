---
classification: internal
project: proj-watchlist
doc_type: decision
---

# Decision: Provider Data Visibility Scoping

Streaming-provider results are fetched and rendered against a single default region for every user of this watchlist app — there is no per-user or per-session region selection.

Because of that, provider data shown to one user is identical to what any other user of the same deployment would see for the same title; there is no user-specific provider visibility rule to enforce yet.

This is a deliberate scope limit, not an oversight: any future region-selection feature must define how a user's chosen region interacts with the cached/fetched provider list before this single-region assumption can be relaxed, since the current fetch and render path has no notion of "whose region" a result belongs to.
