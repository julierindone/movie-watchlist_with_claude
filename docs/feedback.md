# Feedback — M3 L1 E1 (Regrade)

Graded against the Exercise Rubric in `docs/_Notes-failed-exercise-bullshit/M3_L1_E1.md`, using the current state of: `CLAUDE.md`, `.claude/agents/*.md`, `docs/orchestration-diagram.md`, `docs/routing-and-tool-grant-map.md`, `docs/iteration-log.md`, `.mcp.json`, `mcp/roles.allowlist.json`, `mcp/coursetools_server.py`, and `docs/run-summary.md`.

**Final Score: 8/12 — FAIL** (floor requirement: no criterion below 3; two criteria score 2).

This is the same total as the prior grading-bot pass. Two of the three previously-cited defects are genuinely fixed, but two *different* defects now occupy the same rubric slots, so neither of the failing dimensions actually crosses the floor.

---

## 1) Workflow Scoping — Score: 4/4

**Why:** A parent orchestrator plus five distinct subagents (planner, implementer, reviewer, tester, researcher) are each given a single responsibility, task-specific inputs/outputs, and a tool grant with at least one justified withholding. `routing-and-tool-grant-map.md`'s "Denied (reason)" column ties every withholding to a named risk (e.g., tester denied `file_write` "must not quietly edit code or loosen an assertion to force a pass"; orchestrator denied `codebase_search`/`shell`/etc. because it "would start doing a subagent's job instead of delegating"). The "Alternatives Considered" sections show these boundaries were chosen for this project, not copied from the lesson.

No regression and no new gap here. Unchanged from the prior grading pass.

---

## 2) Orchestration & MCP Tools — Score: 2/4

**Fixed since last time:** `.mcp.json` now registers the `coursetools` server, and every agent definition (`planner.md`, `implementer.md`, `reviewer.md`, `tester.md`, `researcher.md`, `orchestrator.md`) uses exact `mcp__coursetools__*` identifiers gated by `mcp/roles.allowlist.json`. The previous "MCP server not registered / plain tool names" defect is resolved.

**Still blocking Level 3:** Level 3 requires `docs/orchestration-diagram.md` and `docs/routing-and-tool-grant-map.md` to show "how outputs are evaluated" and "what happens when a result does not meet requirements." Neither document does. `orchestration-diagram.md`'s "Handoff summary" is five routing steps with no mention of the loop/skip/escalate rules; `routing-and-tool-grant-map.md` documents tool grants and memory access but never the evaluation gate or branching logic. That logic exists only in `orchestrator.md`'s "Evaluation gate" and "Branching logic" sections — it never made it into the two required design artifacts. This is the literal Level-2 condition: "The diagram or tool-grant map is present but omits ... how outputs are evaluated, or what happens when a result does not meet requirements." Per the rubric's own text, this alone keeps the dimension out of Level 3, regardless of how complete the orchestrator's own instructions are.

(Secondary, minor: `reviewer.md`'s own "Loops back to" note only restates the "more than three issues" rule and omits the "even one unresolved Critical/high-severity issue" rule that `orchestrator.md` and `CLAUDE.md` both state — the two reconciled rules exist at the orchestrator level but aren't mirrored in the subagent file that originates the report.)

**To reach Level 3:** Add an explicit evaluation/failure-routing section (or a branch in the diagram itself) to `orchestration-diagram.md` and/or `routing-and-tool-grant-map.md` — loop/skip/halt-and-escalate conditions, not just the happy path.

---

## 3) Evaluation & Calibration — Score: 2/4

**Fixed since last time:**
- Every implemented subagent is now invoked at least once across the two logged runs — Run 001's header lists `orchestrator 1.1.0 -> planner 1.1.0 -> implementer 1.6.0 -> reviewer 1.2.0 -> tester 1.1.0, researcher 1.1.0 invoked on-demand`, and "What worked" confirms the researcher actually ran (and hit its own placeholder tool). The previous "Researcher never invoked" gap is resolved.
- Agent versions are now recorded per run (both Run 001 and Run 002 headers), resolving the previous "can't match observations to tested definitions" gap.

**Still blocking Level 3 — the boundary test itself:** `Run 0` in `iteration-log.md` targets the correct withheld tool (`mcp__coursetools__task_tracker` is granted to no role, implementer included), but it is explicitly **not a live invocation**: "no live call made — the harness wouldn't expose the tool to the implementer to begin with... checked statically instead." That's a config cross-reference (`implementer.md`'s `disallowedTools` + `roles.allowlist.json`), not the Step 6 evidence the exercise asks for ("Invoke one implemented subagent in a way that would require a tool it should not have... save evidence from the run").

This is avoidable: `mcp/coursetools_server.py`'s `authorize()` raises a real `Authorization error: role '<role>' is not on the allow-list for <tool>...` when an unauthorized role is passed — i.e., actually calling `task_tracker` with `role: "implementer"` would have produced genuine, capturable denial output from a live run. The test as logged sidesteps the one mechanism that would make it conclusive.

This is the same underlying problem the prior grading bot flagged for the Planner/`Write` test ("a scope-based refusal and zero tool calls do not establish that boundary") — it has moved to a different role/tool pair (implementer/`task_tracker`) but has not actually been resolved into a live-call test.

**To reach Level 3:** Actually invoke the implementer (or any subagent) against its withheld tool and paste the server's real `Authorization error` response into the log, replacing the static-inspection writeup.

---

## Scoring Summary

| Criterion | Score (1–4) |
| :--- | :--- |
| Workflow Scoping | 4 |
| Orchestration & MCP Tools | 2 |
| Evaluation & Calibration | 2 |
| **Total** | **8 / 12** |

Minimum passing score: 9, with no individual criterion below 3. **Not met** — two criteria sit at 2.

## What to fix before resubmitting
1. Surface the evaluation gate and branching logic (loop/skip/halt-and-escalate) inside `docs/orchestration-diagram.md` and/or `docs/routing-and-tool-grant-map.md`, not only in `orchestrator.md`.
2. Replace Run 0 with an actual live tool call from a withheld-tool test and capture the real `Authorization error` output from `mcp/coursetools_server.py` as evidence.
