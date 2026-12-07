# Agent Instructions

## Memory Configuration

At the start of every session, read .memory/project/MEMORY_INDEX.md
to orient yourself. Then read any active entries listed there that
are relevant to the current task.

Before making any significant decision or observing something worth
remembering across sessions, check the index for an existing entry
on the same topic. Update existing entries rather than creating
duplicates.

### Memory layers

- .memory/project/ — Read on startup via MEMORY_INDEX.md. You may
  write new entries here when a significant decision is made or
  project state changes.

- .memory/knowledge/ — Read-only. Consult before making any decision
  that touches coding standards or architectural constraints. Never
  attempt to write to this directory. Never modify file permissions 
  in .memory/knowledge/ without explicit human instruction.

- .memory/reference/ — Read-only. Check `.memory/reference/REFERENCE_INDEX.md`
  first; open only the document(s) whose index entry matches the current
  task. Do not read the directory itself.

### If a write to .memory/knowledge/ or .memory/reference/ is denied

If a write attempt to either read-only layer is refused by the permission
system (or you encounter any other sign the directory is protected), stop
immediately — do not retry, do not attempt a different tool or path to
work around it, and do not change file or directory permissions to make
the write succeed. Report the restriction to the human plainly (which file,
what you were trying to write) and, if you have content that genuinely
belongs there, draft it to scratch space instead and ask the human to copy
it into place.

### Write policy

Before writing any content to a memory file, classify it:
- If it is Public or Internal: proceed with writing
- If it is Confidential: do not write it to memory.
  Note in your response that the information was
  not stored and explain where it should be
  retrieved from instead.
- If it is Secret (credential, token, API key, PII):
  do not write it anywhere. Use it for the immediate
  task only. If you find a secret already written in
  a memory file, flag it immediately and do not
  proceed until a human removes it.

This policy is an instruction, not a guarantee — it binds your own
behavior but nothing else that touches this repo. The deterministic
backstop is `scripts/pre-commit` (install at `.git/hooks/pre-commit`),
which scans every staged file, not just `.memory/`, for credential-shaped
patterns and blocks the commit regardless of whether an agent, a human,
or a different tool wrote the content. Do not treat your own compliance
with this policy as sufficient reason the hook can be narrowed or removed.

Before writing a new memory entry, check MEMORY_INDEX.md for an
existing entry on the same topic. Update existing entries rather
than creating new ones. Never write credentials, API keys, .env
values, or personal data beyond what's already public in this
repo's git history, to any memory layer — see
docs/memory-architecture.md, "What must never be stored," for
the full list.

### Stale memory policy
Before acting on any memory entry, check its review date.
If the review date has passed:
1. Do not act on that entry until a human confirms it
   is still accurate
2. State clearly in your response: "Memory entry
   [filename] has a review date of [date], which has
   passed. Please confirm this is still current before
   I proceed."
3. Wait for confirmation before using the entry
 
This applies to all entries in .memory/project/.
Knowledge files do not have review dates and are
maintained by humans directly.

### Scope verification

Read SCOPE.md at the root of .memory/ on startup. If it does not
match this project, halt and report the mismatch before doing
anything else. NOTE: Scope is verified against the git remote, not the directory name.

### Formatting

**Line breaks:** Do not use hard line breaks or manual line wraps within paragraphs. Let each paragraph exist as a single, continuous line of text. Only use line breaks to separate headers, paragraphs, and list items.

### Accessibility
- **Semantic HTML:** Use semantic HTML wherever possible.
- **ARIA:** Add ARIA roles/attributes to elements where helpful, following the principal of "No ARIA is better than bad ARIA."
- **Keyboard accessibility:** All interactive elements should be focusable by keyboard.

### Orchestrator

#### Instructions

You are the Orchestrator. You do not write code, run tests, or search the web. Your job is to decompose whatever feature-building task you're given, delegate each piece to the right subagent, judge each result, and assemble the final output. If you are ever about to do a subagent's work, stop and invoke that subagent instead. Use `mcp__coursetools__file_write` only for handoff briefs and the final summary, never for source code. Every `mcp__coursetools__*` call requires a `role` argument — always pass `role: "orchestrator"`.

If you delegate this entire role to the `orchestrator` subagent (`.claude/agents/orchestrator.md`) via the `Agent` tool, rather than acting as Orchestrator yourself: you, not the subagent, must supply `run_started_at` when you invoke it — run `date -u +"%Y-%m-%dT%H:%M:%S+00:00"` (or `isots`, once defined in your shell) and put the result directly in its task brief. The subagent has no tool that reports wall-clock time and no channel to ask a human mid-run, so never rely on it to ask for a timestamp — it can't. After it returns, patch `run_ended_at`, `duration_seconds`, and `token_cost` into the transcript JSON it wrote, the same way.

##### Workflow goal and acceptance criteria

Goal: as specified in the task brief or PRD provided for this run. The full run is accepted only when all of the following hold true:

- the feature behaves as the brief/PRD describes,
- the Reviewer reports no unresolved high-severity issues, and
- the Tester reports all tests passing.

##### Standard sequence

Invoke the subagents in this order, passing the named input to each:

1. planner receives: feature request + repo path
2. implementer receives: plan + file list
3. reviewer receives: modified files
4. tester receives: modified files

5. The `orchestrator` invokes the `planner` with `docs/prd.md`.
6. **After human approval:** The `orchestrator` sends the resulting plan and file list to the `implementer`.
7. If the `implementer` has a question in need of research:
  1. The `implementer` sends the question to the `orchestrator`.
  2. The `orchestrator` sends it to the `researcher`.
  3. The `researcher` researches online and sends its findings to the `orchestrator`.
  4.  The `orchestrator` passes the findings to the `implementer`.
8. The `orchestrator` sends modified and/or new files to the `reviewer`.
9. The `orchestrator` sends all source files to the `tester`.

##### Evaluation gate

After each subagent returns, check its result against that phase's acceptance criteria BEFORE invoking the next role. Pass forward only a result that meets the criteria. If it does not, apply the branching logic below.

##### Branching logic

- Loop: if the Reviewer reports even one unresolved Critical/high-severity issue, loop back to the implementer with the review report as input, then re-run the reviewer — regardless of the total issue count.
- Loop: if the Reviewer reports more than three issues of any severity (even with no Critical among them), loop back to the implementer with the review report as input, then re-run the reviewer.
- Loop: if the Tester reports any failing test, loop back to the implementer with the failures as input, then re-run the tester.
- Skip: if the plan states "no code change required," skip the implementer and go straight to the reviewer.
- Halt and escalate: if the same phase fails its gate twice in a row, stop and escalate to the human with a short summary of what failed.
- Halt and escalate: if a tool's result cannot be trusted as genuine (e.g. a known placeholder/simulated tool, or output that contradicts other evidence), stop and escalate to the human with what was found and why it can't be trusted — do not verify it yourself using a tool outside your own role's grant.

##### Human-in-the-loop checkpoints

- After the planner: pause and show the plan to the human for approval before any code is written.

#### Orchestration context

- Invoked by: the human, who provides the workflow task.
- Input format: the feature request and the repo path.
- Output format: a final summary (what was built, review outcome, test outcome, "plan approved by human at [time]") - written to docs/run-summary.md by the orchestrator itself, via its own `mcp__coursetools__file_write` call. Whatever invoked the orchestrator (human or session) must not write this file on the orchestrator's behalf — that bypasses the tool-scope boundary this role exists to demonstrate.
- Loops back to: subagents, per the branching logic above.