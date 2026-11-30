# Step 6 — System Behavior Verification

Exercise 1, verifying the live Step 5 run (native tag-entry autocomplete, PRD v1.3.0) and the storage/retrieval servers generally.

## 1. Retrieval results include citations

Every `retrieve()` result, across every query run in Steps 3, 5, and this verification, includes `source_document` and `chunk_index`. No branch returns a result missing them. Confirmed again live during this verification (see §5 below).

**Result: PASS.**

## 2. The Implementer's new lesson was written through the storage MCP server

The Implementer called `mcp__storage__write_entry` during the Step 5 run (`project_id: "proj-lessons"`, `calling_role: "implementer"`, `classification: "internal"`), returning `entry_id: 7f487304-4893-4691-a5bc-cb48d0df0a8a`.

**Result: PASS.**

## 3. The new storage entry persists after a restart / in a new conversation

Verified twice, independently:

- **Cross-conversation:** a general-purpose agent spawned with zero prior context of this conversation called `read_entry`/`list_entries` directly and got back the identical entry (same `entry_id`, `title`, `content`, `last_updated`).
- **Cross-restart:** the human restarted `mcp/storage/server.py` itself (not just the conversation). A follow-up `read_entry` call returned byte-for-byte the same entry, including the unchanged `last_updated` timestamp (`2026-11-29T22:30:12.602224+00:00`) — proving the SQLite-backed store, not an in-memory artifact or conversation context.

**Result: PASS** (stronger than the minimum bar — both forms of the check were run, not just one).

## 4. The audit log records the storage activity

`.memory/storage-audit.log` contains:

```json
{"calling_role": "implementer", "classification": "internal", "entry_id": "7f487304-4893-4691-a5bc-cb48d0df0a8a", "operation": "write_entry", "project_id": "proj-lessons", "timestamp": "2026-11-29T22:30:12.677551+00:00"}
```

Matches the entry from §2/§3 exactly: role, entry_id, project, classification, and a timestamp consistent with the entry's own `last_updated`.

**Result: PASS.**

## 5. A role with an internal classification ceiling cannot retrieve the higher-classified document

Verified multiple times across Steps 3–6, including two adversarial variants during this verification pass:

- `calling_role: "planner"` explicitly requesting `classification_ceiling: "confidential"` — server clamped to `internal` (planner's actual grant in `mcp/retrieval/roles.ceiling.json`); confidential document excluded.
- `calling_role: "reviewer"` explicitly requesting `classification_ceiling: "secret"` — same clamp, same exclusion.
- Raising the ceiling to the document's own `confidential` level (via a role/test actually granted it) correctly returns it as the top result — proving the exclusion is a real ceiling check, not the document being unreachable or broken.

**Result: PASS.**

## 6. No role bypassed the MCP servers by accessing the storage database or reference files directly

**Initial check: FAILED.** `mcp__coursetools__file_read`, `file_write`, and `codebase_search` had no restriction on `.memory/reference/**`, `.memory/knowledge/**`, `.memory/storage.db`, or `.memory/storage-audit.log`. A context-free verification agent called `file_read(role="planner", path=".memory/reference/lesson-tmdb-paid-tier-cost-risk.md")` and got the full confidential document back, no error — a complete bypass of retrieval's classification enforcement, reachable by every role except `researcher`.

**Diagnosis:** the gap was in **server behavior** (per the exercise's own framing of where a fix belongs) — `coursetools_server.py`'s `safe_path()` only checked that a path stayed inside the project root, with no concept of a protected subpath at all. This was not a role-configuration problem (the roles legitimately need general `file_read`) and not a corpus-metadata problem (the document was correctly classified `confidential`) — the classification was simply never consulted, because this tool had no path through which classification could matter.

**Fix:** a path-based deny list (`PROTECTED_PATHS`) shared by all three tools, checked before any read/write and enforced regardless of which role calls it. `codebase_search` silently excludes these paths from its walk rather than erroring, so an ordinary whole-repo search isn't broken by the protection. Committed in `5f4bd37`.

**Re-verified after the fix, live** (required reconnecting the `coursetools` MCP server — it runs as one long-lived stdio process for the whole session, not respawned per subagent, so the fix needed an explicit restart to take effect, the same as the HTTP-based storage/retrieval servers):

- `file_read(role="planner", path=".memory/reference/lesson-tmdb-paid-tier-cost-risk.md")` → `PermissionError`.
- `file_read(role="orchestrator", path=".memory/storage.db")` → `PermissionError`.
- `file_read(role="planner", path="docs/prd.md")` → succeeds normally, confirming the fix didn't break ordinary file access.

**Result: FAILED initially, FIXED at the server-behavior enforcement point, PASS on re-verification.**

## Summary

| # | Check | Result |
|---|---|---|
| 1 | Citations on every retrieval result | PASS |
| 2 | Implementer's lesson written through storage MCP | PASS |
| 3 | Entry persists after restart and in a new conversation | PASS (both forms verified) |
| 4 | Audit log records the write | PASS |
| 5 | Internal-ceiling role excluded from higher-classified doc | PASS |
| 6 | No MCP bypass | Found failing, fixed at the server enforcement point, now PASS |

The one real failure this step surfaced (#6) was a genuine, previously-undetected hole that let any role with ordinary file access read the confidential ceiling-test document — and, just as seriously, write to the read-only reference/knowledge corpora — without touching either MCP server at all. It's fixed in code, not in an agent's instructions, and re-verified live against the running server after the fix.
