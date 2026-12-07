---
name: feedback-test-runner-escalation
description: When the orchestrator's Tester hits the placeholder test_runner tool, run real vitest myself immediately and ask for one combined confirmation, not a multi-step back-and-forth.
metadata:
  type: feedback
---

When the orchestrator/Tester subagent escalates because `mcp__coursetools__test_runner` returned its known non-functional placeholder result (see `docs/run-summary.md`'s "Other flagged items", run RUN-20261204-034618 and RUN-20261207-213117), don't just relay the escalation and wait. Immediately run the real suite myself (`npx vitest run`, plus a `-t` scoped run for the specific new tests if useful) and present the human with one combined message: what ran, pass/fail counts, and a single ask to confirm before telling the orchestrator to record it as a `human_intervention` event and proceed.

**Why:** User confirmed 2026-12-07 after this pattern played out at normal length once — they don't want the extra round trip of "here's what I found, should I run it?" followed by "here are the results, OK to proceed?". One combined turn is enough as long as a real human confirmation still happens before the orchestrator finalizes the run. This does NOT mean removing the human checkpoint itself — the user explicitly agreed the escalation-to-human step must stay (it's the point of this course exercise, see `docs/run-summary.md` and `CLAUDE.md`'s orchestrator role); it only means compressing how I present it.

**How to apply:** Only for this specific pattern (Tester blocked on the placeholder test_runner tool). Still get an explicit human go-ahead before relaying "proceed/finalize" to the orchestrator — just fold the test-run step and the ask into one turn instead of two.
