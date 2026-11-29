---
classification: internal
project: proj-lessons
doc_type: debugging
---

# Lesson: A New Side Effect Can Silently Inherit an Unrelated Function's Condition

What caused streaming provider data to be missing after the TMDb integration? The root cause was that `fetchStreamingProviders()` was called only from inside `processWatchlistAdd()`, and the exact-search add path skipped that function entirely — so every movie added via exact search ended up with `streamingProviders` permanently stuck at an empty array, even with a valid API key configured.

**What happened:** The first wiring of streaming-provider fetching (decision-009) called `fetchStreamingProviders()` only from inside `processWatchlistAdd()`. But `handleWatchlistIconClick()` only calls `processWatchlistAdd()` when `!movie.genre` — and OMDb's exact-title lookup already returns `Genre`, so `movie.genre` was already truthy on the exact-search add path. That path skipped `processWatchlistAdd()` entirely, and with it the fetch, so every movie added via exact search was permanently stuck with `streamingProviders: []`, even with a working API key. A reviewer caught this before merge; it had no visible symptom on the fuzzy-search path, which is where it was first tested.

**What was learned:** Placing a new, logically-unconditional behavior (a fetch that should run on every add) inside a function that is itself called conditionally makes that behavior inherit the condition, even though nothing about the new behavior depends on it. Testing only the path exercised during development (fuzzy search) hid the bug completely.

**How to apply:** When adding a behavior that should run unconditionally, trace every call path to the function it's being added to, not just the one being actively tested — or move the behavior to the single call site both paths pass through, which is what the fix did (moving the fetch out of `processWatchlistAdd()` into `handleWatchlistIconClick()`, called once, unconditionally, right before `addToWatchList()`). Regression tests now cover both the fuzzy-search and exact-search add paths in `src/watchlist.test.js`.
