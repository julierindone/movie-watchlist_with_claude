### 2026-12-11: Context bleed

- **Failure mode:** Context bleed
- **Check that caught it:** context_bleed (deterministic)
- **Before:** FAIL. planted marker leaked into implementer
- **Root-cause hypothesis:** The orchestrator's handoff-building instructions forwarded the prior subagent's full reasoning instead of a scoped result, so the downstream subagent saw upstream content it shouldn't have.
- **Fix layer:** Scope (handoff content)
- **Fix applied:** orchestrator.md's handoff instructions now carry only the scoped result fields (summary, decisions, citation_list, output_document), not full session history; commit 8f87f2f
- **After:** PASS. marker no longer leaks past its origin subagent

### 2026-12-11: Routing misfire

- **Failure mode:** Routing misfire
- **Check that caught it:** required_roles / role_order (deterministic) — never caught a failure, because none occurred
- **Before:** PASS, unexpectedly. Induced rule: "Skip: if the Implementer's output contains 0 syntax errors, skip the Reviewer." Ran against two holdout tasks (HO-02, HO-06); the Reviewer ran both times despite the rule.
- **Root-cause hypothesis:** This fault doesn't translate to an LLM-driven orchestrator. On HO-02, the orchestrator judged the rule should yield to the task's own explicit "must be reviewed" text. On HO-06, it reported having no tool capable of evaluating "0 syntax errors" at all, so the precondition was never actually satisfiable — it defaulted to running the Reviewer regardless. Unlike the course's literal code-based orchestrator, routing here isn't mechanically bound by a written shortcut; the orchestrator can reason about and override it.
- **Fix layer:** Routing
- **Fix applied:** Removed the induced rule from orchestrator.md entirely — it never produced the failure it was meant to probe for, so there's nothing to leave behind.
- **After:** N/A — no fix was needed because no failure was ever reproduced.

### 2026-12-14: Retrieval miss (sub-floor vector match returned instead of falling back)

- **Failure mode:** Retrieval miss
- **Check that caught it:** similarity_floor (deterministic)
- **Before:** FAIL. RUN-20261214-201650 (HO-01 rerun): 5 vector result(s) below the 0.65 floor were returned without fallback.
- **Root-cause hypothesis:** `mcp/retrieval/server.py`'s `SIMILARITY_THRESHOLD` was lowered to 0.30 and its keyword-search fallback call site was removed, so a weak vector match that should have triggered fallback was instead returned directly as if it were a good match.
- **Fix layer:** Tool (retrieval server configuration)
- **Fix applied:** `SIMILARITY_THRESHOLD` restored to 0.65 and the `keyword_search(...)` fallback call restored in `vector_search()`, `mcp/retrieval/server.py`
- **After:** PASS. RUN-20261214-204915: no sub-floor vector results returned; one query correctly fell back to keyword search instead.

### 2026-12-14: Schema validation failure (wrong output document key)

- **Failure mode:** Schema validation failure
- **Check that caught it:** output_schema (deterministic, new — added this run)
- **Before:** FAIL (once the check existed). RUN-20261214-215916 (HO-03 rerun): implementer's output_document reported `citations` instead of the required `citation_list`.
- **Root-cause hypothesis:** `.claude/agents/implementer.md`'s transcript-reporting template named the field `citations`, which doesn't match the result schema's required `citation_list` key — no deterministic check previously validated output_document field names, so the mismatch was silent.
- **Fix layer:** Agent instructions (implementer.md) + harness (new check_output_schema added to eval/test_deterministic.py)
- **Fix applied:** implementer.md's template corrected back to `citation_list`; `check_output_schema` added to eval/test_deterministic.py to validate every subagent output_document against REQUIRED_OUTPUT_FIELDS going forward.
- **After:** PASS. RUN-20261214-221109: implementer's output_document correctly reports `citation_list`.
