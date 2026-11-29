# Routing and Tool Grant Map

Project: `movie-watchlist_with_claude`

This map is the design decision of record. Agent definitions in `.claude/agents/` implement this table. When a definition and this map disagree, update the definition to match the map.

Tools are provided by the `coursetools` MCP server (registered in `.mcp.json`, implemented in `mcp/coursetools_server.py`). Every tool call is gated server-side by a role argument checked against `mcp/roles.allowlist.json` — a call from a role not on a tool's allow-list fails authorization even if the caller's own agent definition lists that tool. The one exception is `Agent` (used only by the orchestrator, to invoke subagents): it has no MCP equivalent and stays a native Claude Code tool.

## Evaluation and failure routing

A tool grant only matters if the orchestrator actually checks results against it and routes failures correctly. After each role returns, the orchestrator evaluates the result against that phase's acceptance criteria before advancing:

- **Loop:** an unresolved Critical/High reviewer issue (regardless of count), more than three reviewer issues of any severity, or any failing test — sends the result back to the `implementer`, then re-runs the gating role.
- **Skip:** a plan stating "no code change required" skips the `implementer` entirely.
- **Halt and escalate:** the same phase failing its gate twice in a row, or a tool result that can't be trusted as genuine (e.g. a placeholder/simulated tool), stops the run and hands it to the human instead of advancing or self-verifying out of scope.

Full branching logic lives in `CLAUDE.md`/`orchestrator.md`; see `orchestration-diagram.md`'s "Evaluation gate and failure routing" section for how it maps onto the handoff sequence above.

## Role grants

| Role | Receives | Produces | Granted | Denied (reason) | Isolation reason | Autonomy |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `planner` | Feature request, repo path | Plan + file list | `mcp__coursetools__file_read`, `mcp__coursetools__codebase_search` | `mcp__coursetools__file_write` (no code changes), `mcp__coursetools__shell` (no shell), `mcp__coursetools__web_search` (research questions route through the orchestrator → Researcher, not a self-serve search), `mcp__coursetools__test_runner`, `mcp__coursetools__task_tracker`, `Agent` (can't spawn its own subagents) | Reads code, never changes it; no write/execute/network access keeps blast radius at zero. | High — plans are cheap to fix, but still pause for human approval before any code is written. |
| `implementer` | Plan + file list, after human approval | Modified/new files | `mcp__coursetools__file_read`, `mcp__coursetools__file_write`, `mcp__coursetools__codebase_search` | `mcp__coursetools__shell` (can't run arbitrary commands or grade its own tests), `mcp__coursetools__test_runner` (can't run or interpret its own test results), `mcp__coursetools__web_search` (must raise questions to the orchestrator for routing, not search independently), `mcp__coursetools__task_tracker`, `Agent` (can't spawn its own subagents) | Needs read/write to change code; no execution tool means it can't run or fake-pass its own tests; no direct web access keeps research questions visible to the orchestrator. | Medium — writes files directly once the plan is approved; no further human pause before Reviewer/Tester. |
| `reviewer` | Modified files | Review report (Critical/Warning/Suggestion) | `mcp__coursetools__file_read`, `mcp__coursetools__codebase_search` | `mcp__coursetools__file_write` (proposes fixes, never applies them), `mcp__coursetools__shell`, `mcp__coursetools__test_runner`, `mcp__coursetools__web_search`, `mcp__coursetools__task_tracker`, `Agent` | Read-only by design; with no write/execute it can only propose, never act, so blast radius is zero even at high autonomy. | High — read-only, proposes but never changes anything. |
| `tester` | Modified files | Pass/fail report | `mcp__coursetools__file_read`, `mcp__coursetools__test_runner` (to run the test suite) | `mcp__coursetools__file_write` (must not quietly edit code or loosen an assertion to force a pass), `mcp__coursetools__codebase_search` (not needed to run the suite it's handed), `mcp__coursetools__shell`, `mcp__coursetools__web_search`, `mcp__coursetools__task_tracker`, `Agent` | Owns test execution only; no write access means a failing test stays a reported failure, not a silently "fixed" one. | Medium — executes the test suite, but bounded to what `test_runner` itself does. |
| `researcher` | A single question, relayed by the orchestrator from the Implementer | Findings + sources | `mcp__coursetools__web_search` | `mcp__coursetools__file_read`/`file_write`/`codebase_search` (no project file access at all), `mcp__coursetools__shell`, `mcp__coursetools__test_runner`, `mcp__coursetools__task_tracker`, `Agent` | Needs outside information only; zero file-system reach means it can't see or touch anything beyond the one question it was asked, and its findings return through the orchestrator rather than landing directly in the Implementer's files. | Medium — invoked ad hoc, only when the Implementer can't resolve something from the codebase or project memory. |
| `orchestrator` | Feature request + repo path, from the human | Final run summary (`docs/run-summary.md`) | `mcp__coursetools__file_read` (handoff/result docs), `mcp__coursetools__file_write` (handoff briefs + final summary only), `Agent` (to invoke subagents — native, no MCP equivalent) | `mcp__coursetools__codebase_search`, `mcp__coursetools__shell`, `mcp__coursetools__test_runner`, `mcp__coursetools__task_tracker`, `mcp__coursetools__web_search` — any code-level or research work must be delegated to a subagent, never done directly | If the orchestrator could edit code, run shell commands, or search directly, it would start doing a subagent's job instead of delegating — exactly what its role forbids. | Medium — coordinates the pipeline and evaluates each gate, but pauses for human approval after the Planner. |

Cross-role check:

- `mcp__coursetools__file_read` is granted to every role except the Researcher, but it's read-only and carries no mutation risk by itself.
- `mcp__coursetools__file_write` appears on only two roles: the Implementer (the only role that should be changing source files) and the orchestrator (scoped to handoff briefs and the final summary only, never source code).
- `mcp__coursetools__shell` and `mcp__coursetools__task_tracker` are registered on the server but granted to **no role at all** — `mcp/roles.allowlist.json` maps both to an empty list, so no agent definition can authorize them regardless of what it requests. They exist to verify that the allow-list, not an individual agent's self-restraint, is what actually blocks a tool.
- `mcp__coursetools__test_runner` appears on only one role, the Tester, and only to run the project's test suite — not arbitrary commands.
- `Agent` appears on only the orchestrator, which is what keeps this a single coordinated pipeline instead of subagents spawning their own subagents unsupervised.
- `mcp__coursetools__web_search` is the only path to information outside this repo, granted solely to the Researcher; even that is routed through the orchestrator rather than called directly by the Implementer.

Alternative considered: letting the Implementer call `mcp__coursetools__web_search` directly when it hits a question, instead of routing through the orchestrator to the Researcher. Ruled out because the hop through the orchestrator is what makes a research detour visible in the run summary — a silent, self-served search would leave no trace of what the Implementer looked up or why.

## Storage and retrieval MCP grants (Exercise 1 — Lessons Learned)

Exercise 1 adds a second grant surface alongside the coursetools table above: the `storage` server (`mcp__storage__*`, port 8001) and the `retrieval` server (`mcp__retrieval__retrieve`, port 8002), both scoped to `project_id: "proj-lessons"`. Each is gated independently, by its own server, not by `mcp/roles.allowlist.json`'s `file_read`/`file_write` rosters:

- `retrieval`'s `retrieve` tool requires `calling_role` and looks up the caller's maximum classification ceiling in `mcp/retrieval/roles.ceiling.json`. A role absent from that map is denied outright (`PermissionError`), not clamped to a default. A granted role's effective ceiling is `min(requested, granted)` — it can narrow its own access by passing a lower ceiling, but can never widen it by passing a higher one.
- `storage`'s five tools (`write_entry`, `read_entry`, `list_entries`, `update_entry`, `delete_entry`) are gated by dedicated `storage_read`/`storage_write` rosters in `mcp/roles.allowlist.json` — not the `file_read`/`file_write` rosters, which gate the unrelated coursetools file-access tool. The server also rejects any write above `classification: internal` outright, regardless of role, so no per-role ceiling is needed on the storage side the way it is on retrieval's.

| Role | Granted | Classification ceiling | Why |
| :--- | :--- | :--- | :--- |
| `planner` | `mcp__retrieval__retrieve` | `internal` | Must retrieve permitted prior Lessons Learned before proposing an approach — this is the exercise's "planning role retrieves before deciding" responsibility. No storage grant: a plan doesn't create a new discovery worth recording. |
| `implementer` | `mcp__storage__write_entry` | n/a (write-only; server already caps writes at `internal`) | The only role whose work generates a new discovery worth recording — this is the exercise's "role that creates/modifies code stores a new lesson" responsibility. No retrieval grant and no storage read: it writes what's new from this run without needing to check prior entries first, keeping the grant to exactly what the responsibility requires. |
| `reviewer` | `mcp__retrieval__retrieve` | `internal` | Must retrieve relevant standards or prior lessons while evaluating the Implementer's work — this is the exercise's "reviewing/verifying role retrieves while evaluating" responsibility. No storage grant: review findings go in its report, not a new storage entry. |
| `tester` | None | n/a | Its responsibility is mechanical pass/fail against the test suite it's handed; evaluating against standards or prior lessons is the Reviewer's job, not a second copy of it here. |
| `researcher` | None | n/a | Operates entirely outside this repo already; the Lessons Learned corpus is project-internal, so there's nothing for this role to retrieve or store. |
| `orchestrator` | `mcp__storage__read_entry`, `mcp__storage__list_entries` | n/a (read-only) | Confirms the Implementer's reported lesson write actually exists as part of its own evaluation gate for that phase — the same "check the result against acceptance criteria before advancing" pattern it already applies to the Reviewer and Tester. No write/update/delete grant: verifying is not the same responsibility as creating. No retrieval grant: the orchestrator coordinates, it doesn't decide how the work should proceed. |

Cross-role check:

- Only the `implementer` can write to storage, and only at `internal` or below — matching it being the one role whose output is a new fact worth recording, and the server's own hard cap on write classification.
- Only the `planner` and `reviewer` can retrieve, and both are capped at `internal` — neither role has a task that legitimately needs to see a `confidential`-or-above document, so neither was granted a higher ceiling even though both are trustworthy roles generally.
- The `orchestrator`'s storage grant is read-only, and exists solely to verify, not to participate in — it enforces the same evaluation-gate pattern the rest of this map already uses for the Reviewer and Tester.
- No role was granted both servers by default, and no role has every operation on the one server it was granted — each grant traces to one specific, named responsibility above, not a blanket "give coding roles everything" default.

Alternative considered: letting the `implementer` also retrieve prior lessons before writing a new one, to avoid recording a near-duplicate. Ruled out for now — the exercise's three required responsibilities (plan retrieves, implementer stores, reviewer/tester retrieves) don't call for a fourth retrieval grant, and adding one "just in case" is exactly the kind of non-narrow default this map is supposed to avoid. If duplicate lessons become a real problem in practice, this is the first grant to revisit.

## Memory layer access

Persistent state for this orchestration's coursetools-level memory lives in `.memory/` (see CLAUDE.md's Memory Configuration section) and is a separate surface from the `storage`/`retrieval` MCP servers above — one is file-based project memory gated by native tool grants, the other is a dedicated MCP surface gated by its own servers. Access to `.memory/` is shaped by which native tools a role already holds, not by a separate permission system. `.claude/settings.json` additionally denies `Edit` on `.memory/knowledge/**` and `.memory/reference/**` project-wide, so those two layers stay read-only regardless of what any individual agent definition grants.

| Role | `.memory/project/` (state, decisions) | `.memory/knowledge/` (coding standards, conventions) | `.memory/reference/` | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `planner` | Read only | Read only | Read only | A plan should fit existing conventions and decisions, but the Planner never records anything — persisting a new decision only makes sense once code actually changes. |
| `implementer` | Read, and write new entries under `.memory/project/decisions/` (following the existing template) plus a pointer in `MEMORY_INDEX.md`; updates its own entries in place rather than duplicating | Read only — binding, never proposed as a change | Read only | The only role whose output creates new architectural facts worth recording. CLAUDE.md's Confidential/Secret write policy applies to every write it makes. |
| `reviewer` | Read only | Read only | Read only | Read-only across the whole repo by design, including memory — it checks whether code and decisions line up with convention, it doesn't record anything itself. |
| `tester` | Read only | Read only | Read only | Works from the modified files and the test command it's given; has no reason to consult or write project memory. |
| `researcher` | None | None | None | Operates entirely outside the repo; findings return as text through the orchestrator, never written to a file. |
| `orchestrator` | Read (e.g. `MEMORY_INDEX.md` to orient itself per CLAUDE.md), write only `docs/run-summary.md` | Read only | Read only | Coordinates the run and writes the final summary, but never a source file or a memory entry — those stay with the role whose job they actually are (the Implementer). |

Cross-role check:

- Only `implementer` has write access to `.memory/project/decisions/`, consistent with it being the only role whose work creates new facts worth recording.
- No role has write access to `.memory/knowledge/` or `.memory/reference/` — enforced twice over, once by each agent's own tool grant (none has `Write` pointed at those paths in its instructions) and again by the `Edit` deny rule in `.claude/settings.json`.
- `researcher` is the only role with zero reach into `.memory/` in either direction, matching its job: answer one question from outside, don't touch the repo.

Alternative considered: granting the Reviewer write access to log a "reviewed, no issues" entry to `.memory/project/`. Ruled out — the Reviewer's report already feeds the run summary the orchestrator writes; a separate memory write would duplicate that record and would hand a deliberately read-only role its first write path for no real benefit.
