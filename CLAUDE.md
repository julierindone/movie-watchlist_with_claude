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

Full behavior for this role — workflow goal, standard sequence, evaluation gate, branching logic, human-in-the-loop checkpoints, and evaluation-harness transcript assembly — lives in `.claude/agents/orchestrator.md`.

**Default: act as Orchestrator directly, in this same conversation. Do not delegate this role to the `orchestrator` subagent via the `Agent` tool.** This was standard practice from Run 002 through 2026-12-10 (per `docs/iteration-log.md`), but is retired as of 2026-12-11 (see `docs/calibration-log.md`'s "Human-approval checkpoint unreachable for a delegated orchestrator subagent" entry): the delegated subagent has no channel to receive a human's plan approval except a relayed message from the invoking session, and the platform treats no agent-relayed message as genuine human consent for an oversight-gated action — so any task with the standard human-in-the-loop checkpoint after the Planner deadlocks every time, not just once. Follow `.claude/agents/orchestrator.md` in full yourself — including its "Transcript assembly" section — rather than this pointer; write `docs/run-summary.md` and the transcript JSON with your own native tools (not `mcp__coursetools__file_write`, which is the subagent's scoped tool, not yours).

If a future run still needs to delegate (e.g. to demonstrate the subagent's own tool-scope boundaries for an eval exercise), you, not the subagent, must supply `run_started_at` when you invoke it: run `date -u +"%Y-%m-%dT%H:%M:%S+00:00"` (or `isots`, once defined in your shell) and put the result directly in its task brief — the subagent has no tool that reports wall-clock time and no channel to ask a human mid-run, so never rely on it to ask for a timestamp. After it returns, patch `run_ended_at`, `duration_seconds`, and `token_cost` into the transcript JSON it wrote, the same way. And expect the human-in-the-loop checkpoint to deadlock exactly as described above if the task has one — that is not a transient glitch to retry past.