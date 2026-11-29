---
classification: internal
project: proj-lessons
doc_type: process
---

# Lesson: A Research Tool Can Fail Silently — Flag Confidence, Don't Hide It

**What happened:** Deciding the TMDb provider-API request/response shape (decision-009) required the `researcher` role to look up live documentation. Its web-search tool was non-functional for that query — it returned a canned, unrelated result regardless of what was asked — but it still produced an answer, drawn from the model's trained knowledge rather than a verified live lookup. The failure wasn't an error message; it was a tool that looked like it worked while quietly not doing its job.

**What was learned:** A broken research tool that returns *something* is more dangerous than one that errors outright, because nothing forces the result to be questioned. The decision record handled this correctly: it stated plainly that the finding was "moderate-confidence, not independently verified," rather than presenting a recollection as a confirmed fact, and the implementation was written defensively (every failure mode, including a wrong assumption about the response shape, degrades to an empty result rather than a thrown error) specifically because of that flagged uncertainty.

**How to apply:** When a tool call completes without an error, still check whether its output is plausible for the query asked — a response that doesn't vary with the input is a sign the tool silently failed. Any finding sourced this way must be labeled with its actual confidence level in the record that depends on it, and downstream code consuming it should fail safe rather than assume correctness. Treat the flag as a standing follow-up until a human verifies it against a real source — this one was confirmed against TMDb's live docs on 2026-11-12, over a month after the original decision.
