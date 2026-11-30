# Exercise 1 — "Lessons Learned" Knowledge Workflow — Final Report

## What was built

A `proj-lessons` Lessons Learned knowledge workflow layered on top of this project's existing orchestration (Planner → Implementer → Reviewer → Tester, via the `orchestrator`):

- A 6-document curated reference corpus (`.memory/reference/lesson-*.md`), five `internal` and one `confidential` ceiling-test document, indexed by a vector+keyword retrieval MCP server.
- A 5-query ground-truth set (`docs/lessons-ground-truth.md`) covering all four required scenario types, validated against the live server (`docs/lessons-retrieval-validation.md`) — 2/5 passing on the first run, 5/5 after diagnosing and fixing three real retrieval shortfalls at the corpus level.
- Deliberate, per-role storage/retrieval grants (`docs/routing-and-tool-grant-map.md`), enforced server-side via `mcp/retrieval/roles.ceiling.json` and dedicated `storage_read`/`storage_write` rosters — not just described in agent instructions.
- A live Step 5 run: a real feature (native tag-entry autocomplete via `<datalist>`, `docs/prd.md` v1.3.0), built through the full pipeline with the Planner retrieving, the Implementer storing a new lesson, and the Reviewer retrieving while evaluating — plan approved by the human directly in conversation before any code was written. The actual query text, citations, returned `entry_id`, and matching audit-log record from these three calls are reproduced in full in `docs/step5-live-run-transcript.md`.
- Step 6 verification of all six required system behaviors (`docs/step6-verification.md`), which caught and fixed a real MCP-bypass vulnerability in `mcp/coursetools_server.py`.

**Outcome:** feature shipped, 198/198 real tests passing (confirmed via a direct `vitest` run after the harness's own `test_runner` tool was correctly identified as a non-functional placeholder and escalated rather than trusted), Reviewer reported 0 Critical issues, one pre-existing security finding (unrelated XSS in `buildTagOptionsHtml()`) logged as a follow-up rather than silently expanding scope.

---

## Question 1 — Corpus vs. storage

Placed in the curated reference corpus: six retrospective Lessons Learned — the chmod/DrvFs permissions finding, the focusout/blur event-delegation lesson, the legacy-backfill/snapshot-test lesson, the fetch-call-site-missed-on-exact-search lesson, the unverified-research-tool lesson, and the synthetic confidential TMDb cost-risk document built specifically as a ceiling-test target.

Written to persistent storage during the workflow: one new entry, written by the Implementer mid-run — a discovery made during this specific implementation (that populateTagFilterOptions()'s single shared early-return guard would have silently broken the new datalist whenever the tag-filter <select> was absent), captured the moment it was found.

Why they belong in different places: the corpus is curated, reviewed, and versioned — each document was written (and in three cases, revised) deliberately, meant to answer open-ended future questions by meaning, and is rebuilt into a disposable search index from a committed, trusted source. Storage is the opposite shape on purpose: an append-only, timestamped, audited record of what actually happened during a run, meant to be looked up by ID or listed by project rather than fuzzy-matched, and captured without requiring human review before it's written. A storage entry is raw output; a corpus document is finished input. (A storage entry could later be promoted into the corpus after a human reviews it — but that promotion step is exactly why the two can't be the same store: the corpus's trustworthiness depends on nothing landing there without that review.)

## Question 2 — Which boundary mattered most, and what proves it

Two boundaries were tested; the coursetools path-based deny list (Step 6, item 6) had the larger effect, because without it the other boundary — retrieval's per-role classification ceiling — was meaningless. A role didn't need to defeat the ceiling check at all; it could walk around the retrieval server entirely.

Evidence the ceiling is enforced by the system, not an instruction: both planner and reviewer were tested explicitly requesting a higher ceiling than their grant (confidential, then secret) — in both cases the server clamped the effective ceiling to the role's actual grant (internal) and excluded the confidential document regardless of what was asked. An instruction can be ignored; a min(requested, granted) computed server-side cannot.

Evidence the coursetools gap was real, and the fix was real: before the fix, a context-free verification agent called mcp__coursetools__file_read(role="planner", path=".memory/reference/lesson-tmdb-paid-tier-cost-risk.md") and got the full confidential document back — no error, no ceiling check of any kind, because that tool never consulted classification at all. After adding a path-based deny list to mcp/coursetools_server.py and reconnecting the server, the identical call returned PermissionError. Same input, same role, different code, different result — the clearest form of "the system enforces this," not a description of intended behavior.

## Question 3 — What the ground-truth evaluation revealed

The first validation run passed only 2 of 5 queries (40%, under the lesson's 80% floor) — not because retrieval was broken, but because genuinely correct matches scored just under the 0.65 confidence threshold (0.62–0.63), and one near-miss decoy legitimately outscored its target on raw semantic similarity.

One result, described: Q3 (near-miss) failed because lesson-unverified-research-flagged-not-trusted.md scored 0.445 against the query vs. the correct document's 0.424 — confirmed by direct embedding math, not a keyword-fallback artifact. Both documents are genuinely about the same real feature (decision-009/TMDb) and share vocabulary, so the embedding model wasn't wrong to find them close; the corpus just didn't give the query enough to tell them apart.

How I'd improve the system, without touching the answer key: every one of the three failures was fixed the same way — adding a short, question-aligned summary paragraph to the affected document (not the query, not the expected answer), written as a full ≥50-word paragraph so the chunker keeps it as its own chunk rather than merging it into an adjacent one and diluting it. This moved Q2/Q5 from 0.62/0.63 to 0.76/0.70, and gave Q3's target a concrete, literal symptom description that pulled it ahead of the decoy. The generalizable fix isn't "write more docs" — it's a corpus-maintenance habit: every Lessons Learned document should open with a one-line, question-phrased summary of its own lesson, written to resemble how someone would actually ask about it, not just state what happened. That's a structural property of the corpus worth carrying forward, not a one-time patch.

---

## Note: `.memory/reference/` dual use

`.memory/reference/` serves two distinct purposes in this repo: it's both the Lessons Learned retrieval corpus for this exercise (`lesson-*.md`, indexed by the retrieval MCP server) and CLAUDE.md's separate read-only general-knowledge reference layer (indexed by `REFERENCE_INDEX.md`, currently empty — no documents have been filed there). The two indexes don't overlap in content; `REFERENCE_INDEX.md` governs ad hoc reference docs an agent would read directly, while the Lessons Learned corpus is reached only through `mcp__retrieval__retrieve`. Flagging this so the directory's dual role is explicit rather than implicit.

---

## Turn-in checklist

| Deliverable                                      | Location                                                                                                                                                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Five to ten classified Lessons Learned documents | `.memory/reference/lesson-*.md` (6 docs)                                                                                                                                                                          |
| Ground-truth query file                          | `docs/lessons-ground-truth.md`                                                                                                                                                                                    |
| Retrieval-validation results                     | `docs/lessons-retrieval-validation.md`                                                                                                                                                                            |
| Updated subagent definitions                     | `.claude/agents/{planner,implementer,reviewer,tester,orchestrator,researcher}.md`                                                                                                                                 |
| Updated routing/tool-grant documentation         | `docs/routing-and-tool-grant-map.md`, `docs/routing-and-tool-grant-map.json`                                                                                                                                      |
| The final report                                 | this document                                                                                                                                                                                                     |
| Other configuration/server files changed         | `mcp/retrieval/server.py`, `mcp/retrieval/roles.ceiling.json`, `mcp/retrieval/SCHEMA.md`, `mcp/storage/server.py`, `mcp/storage/SCHEMA.md`, `mcp/roles.allowlist.json`, `mcp/coursetools_server.py`, `.gitignore` |
| Step 6 verification report                       | `docs/step6-verification.md`                                                                                                                                                                                      |
| Live-run retrieval/storage transcript            | `docs/step5-live-run-transcript.md`                                                                                                                                                                               |
| The live Step 5 feature itself                   | `docs/prd.md` (v1.3.0), `watchlist.html`, `src/watchlist.js`, `src/render.js`, `src/watchlist.test.js`, `src/render.test.js`, `.memory/project/decisions/decision-011.md`                                         |
| Project memory updates                           | `.memory/project/current-state.md`, `.memory/project/MEMORY_INDEX.md`                                                                                                                                             |
