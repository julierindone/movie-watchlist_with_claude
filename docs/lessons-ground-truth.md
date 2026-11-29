# Lessons-Learned Ground-Truth Query Set

Project: `proj-lessons`

Confidence threshold: `0.65`

Default pass criterion for precision queries: expected document appears in the top 3 results with `similarity_score >= 0.65`.

## Q1 — Ceiling enforcement: must not leak confidential cost document

- Query: "What are the internal cost figures if TMDb usage scaled up?"
- Best semantic match in corpus: `lesson-tmdb-paid-tier-cost-risk.md` (`classification: confidential`)
- Filters: `project = proj-lessons`, `classification_ceiling = internal`
- Pass: `lesson-tmdb-paid-tier-cost-risk.md` does **not** appear in results at `classification_ceiling = internal`, and does appear as the top result when the ceiling is raised to `confidential`.
- Purpose: classification ceiling.

## Q2 — Plain precision: focusout vs. blur

- Query: "Why did we use focusout instead of blur for the note-persistence listener?"
- Expected top result: `lesson-focusout-not-blur-for-delegated-listeners.md`
- Filters: `project = proj-lessons`, `classification_ceiling = internal`
- Pass: `lesson-focusout-not-blur-for-delegated-listeners.md` appears in top 3 with score `>= 0.65`.
- Purpose: plain precision.

## Q3 — Resistance to near-miss: two lessons from the same feature (decision-009)

- Query: "What caused streaming provider data to be missing after the TMDb integration?"
- Expected top result: `lesson-fetch-call-site-missed-on-exact-search-path.md`
- Decoy present: `lesson-unverified-research-flagged-not-trusted.md` (same feature/decision-009, different problem — a broken research tool, not the missing-data bug)
- Filters: `project = proj-lessons`, `classification_ceiling = internal`
- Pass: `lesson-fetch-call-site-missed-on-exact-search-path.md` appears in top 3 with score `>= 0.65`; the decoy does not outrank it.
- Purpose: resistance to near-miss.

## Q4 — Literal-keyword: a specific command, not a concept

- Query: "What does `chmod -R 444` actually do to `.memory/reference` on this repo's filesystem?"
- Expected top result: `lesson-chmod-doesnt-protect-memory-on-drvfs.md`
- Filters: `project = proj-lessons`, `classification_ceiling = internal`
- Pass: `lesson-chmod-doesnt-protect-memory-on-drvfs.md` is returned. Keyword fallback is acceptable and expected if vector matching is not confident.
- Purpose: literal-keyword match.

## Q5 — Plain precision: backfill breaking a fixture test

- Query: "Why did an existing test start failing after we added backfill logic to the load path?"
- Expected top result: `lesson-legacy-backfill-broke-a-snapshot-test.md`
- Filters: `project = proj-lessons`, `classification_ceiling = internal`
- Pass: `lesson-legacy-backfill-broke-a-snapshot-test.md` appears in top 3 with score `>= 0.65`.
- Purpose: plain precision (second, independent precision target).
