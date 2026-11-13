![orchestration diagram for feature-builder](orchestration-diagram.png)



## Handoff summary

1. The `orchestrator` invokes the `planner` with `PRD.md`.
2. **After human approval:** The `orchestrator` sends the resulting plan and file list to the `implementer`.
3. If the `implementer` has a question in need of research:
   1. The `implementer` sends the question to the `orchestrator`.
   2. The `orchestrator` sends it to the `researcher`.
   3. The `researcher` researches online and sends its findings to the `orchestrator`.
   4.  The `orchestrator` passes the findings to the `implementer`.
4. The `orchestrator` sends modified and/or new files to the `reviewer`.
5. The `orchestrator` sends all source files to the `tester`.

## Evaluation gate and failure routing

After each step above, the orchestrator checks the result against that phase's acceptance criteria before moving to the next step. If a result doesn't meet the criteria:

- **Loop (reviewer, Critical/High):** even one unresolved Critical/High-severity issue sends the review report back to the `implementer`, then re-runs the `reviewer` — regardless of total issue count.
- **Loop (reviewer, volume):** more than three issues of any severity, with no Critical among them, also sends the review report back to the `implementer`, then re-runs the `reviewer`.
- **Loop (tester):** any failing test sends the failures back to the `implementer`, then re-runs the `tester`.
- **Skip:** if the plan states "no code change required," skip the `implementer` and go straight to the `reviewer`.
- **Halt and escalate (repeated failure):** the same phase failing its gate twice in a row stops the run and escalates to the human with a summary of what failed.
- **Halt and escalate (untrustworthy tool result):** a tool result that can't be trusted as genuine (e.g. a known placeholder/simulated tool) stops the run and escalates to the human with what was found — the orchestrator does not verify it with a tool outside its own role's grant.

Only a result that passes its gate moves to the next step; nothing advances on the happy path alone.