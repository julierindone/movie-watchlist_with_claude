---
classification: internal
project: proj-lessons
doc_type: testing
---

# Lesson: A Load-Path Backfill Will Break `toEqual`-Style Fixture Tests

Why did this test start failing? Adding backfill logic to the load path changed the loaded data's shape, so an existing toEqual fixture test correctly failed — that was expected, not a bug.

**What happened:** Decision-007 added `backfillLegacyWatchlistFields()` so `initLocalStorageWatchlist()` migrates missing `notes`/`tags` onto legacy items at load time, instead of relying only on scattered `?? ''`/`?? []` read-site fallbacks. This changed what the load function actually returns, which broke an existing test asserting the loaded array matched the raw stored fixture exactly via `toEqual`.

**What was learned:** Any migration or backfill logic added to a load path will change the shape of what that path returns — and a `toEqual`-style test comparing against the raw, pre-migration fixture will fail, correctly, because the behavior genuinely changed. The `test-repair` agent run against this left the failure as-is rather than auto-updating the fixture, because whether the new shape was the intended, correct one was a human judgment call, not a mechanical drift.

**How to apply:** When adding backfill or migration behavior to any read/load path in this app, expect fixture-equality tests on that exact path to fail, and treat that failure as a decision checkpoint — confirm with a human which shape is now correct — rather than reflexively updating the expected fixture to match the new output. Only update the fixture after that confirmation (as was done here, resolved 2026-10-20, updating `src/watchlist.test.js`'s expected fixture to include the backfilled fields).
