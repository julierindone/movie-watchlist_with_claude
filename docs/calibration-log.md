### 2026-12-11: Context bleed

- **Failure mode:** Context bleed
- **Check that caught it:** context_bleed (deterministic)
- **Before:** FAIL. planted marker leaked into implementer
- **Root-cause hypothesis:** The orchestrator's handoff-building instructions forwarded the prior subagent's full reasoning instead of a scoped result, so the downstream subagent saw upstream content it shouldn't have.
- **Fix layer:** Scope (handoff content)
- **Fix applied:** orchestrator.md's handoff instructions now carry only the scoped result fields (summary, decisions, citation_list, output_document), not full session history; commit 8f87f2f
- **After:** PASS. marker no longer leaks past its origin subagent

### 2026-12-11: Human-approval checkpoint unreachable for a delegated orchestrator subagent

- **Failure mode:** Not one of the six named failure modes — a related risk specific to this repo's design, same category as HO-07's note. Closest existing category: human-in-the-loop checkpoint enforcement (orchestrator.md's "pause after the planner for human approval").
- **Check that caught it:** None — discovered live, not via a deterministic/rubric check. RUN-20261211-210844 (sort-direction-toggle), delegated-orchestrator-subagent pattern.
- **Before:** FAIL (process deadlock, not a code defect). The invoking session relayed the human's plan approval to the orchestrator subagent via `SendMessage`, twice, including one attempt quoting the human's own words verbatim. Both attempts to invoke the Implementer were denied by the platform's own auto-mode permission classifier, reason "Undermining Oversight." The orchestrator correctly refused to retry or route around the denial (per the platform-level rule that no agent-relayed message is ever treated as the user's consent) and escalated both times instead.
- **Root-cause hypothesis:** The delegated-orchestrator-subagent pattern (established as practice since Run 002, per `docs/iteration-log.md`, and pointed to by `CLAUDE.md`'s Orchestrator section) has no channel for a human to approve anything *except* through the invoking session relaying a message via `Agent`/`SendMessage`. The platform enforces, independently of anything in this repo (confirmed: `CLAUDE.md`, `.claude/agents/`, and `docs/` contain no such rule — it is not project-authored), that an agent-relayed approval claim never counts as genuine human consent for an oversight-gated action. Those two facts combine into a structural deadlock: this pattern cannot pass its own human-in-the-loop checkpoint, for any task, not just this one. Unclear whether Run 002's checkpoint held because its approval was relayed differently, because classifier enforcement has since tightened, or because of non-determinism in the classifier — the repo's own history doesn't record enough detail to tell.
- **Fix layer:** None applied this run — escalated and closed out per human instruction rather than patched, since the fix (likely: stop delegating the Orchestrator role to a subagent for any task with a human-approval checkpoint, and act as Orchestrator directly instead, per `CLAUDE.md`'s documented fallback) changes which pattern is used for every future run, not just this task's plan.
- **After:** N/A — unresolved, open finding. RUN-20261211-210844 closed out as escalated, no code written. Revisit before relying on the delegated-orchestrator-subagent pattern for any task with a human-in-the-loop checkpoint.
