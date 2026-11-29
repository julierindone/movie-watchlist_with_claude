---
classification: internal
project: proj-lessons
doc_type: deployment
---

# Lesson: `chmod` Does Not Protect `.memory/knowledge/` Here

**What happened:** The course prescribed `chmod -R 444` to make `.memory/knowledge/` and `.memory/reference/` read-only to the agent. Testing it against this repo found three separate reasons it does nothing: this repo sits on a Windows/DrvFs mount that stores no Unix mode bits at all, the agent runs as root which bypasses mode bits regardless, and git only preserves the executable bit so even a working chmod would not survive a clone.

**What was learned:** A protection mechanism that depends on filesystem permissions is not actually enforcing anything in this environment — it looks like a safeguard but silently does nothing, which is worse than no safeguard because it invites false confidence.

**How to apply:** Enforce read-only directories with a harness-level control instead — an `Edit()` deny rule in `.claude/settings.json` covering the path. It is checked before the tool call runs, is independent of uid and filesystem, and is tracked in git so it travels with the repo. Before trusting any "protected" directory in this project, verify the deny rule actually exists and fires — do not assume a chmod'd-looking directory is enforcing anything. Full reasoning and live verification: `docs/memory-directory-permissions.md`.
