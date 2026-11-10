# Coursetools MCP Server

This folder provides the MCP server backing this project's scoped-agent orchestration. It is intentionally simple and safe, with simulated tool behavior rather than real backends. The server exposes individually grantable tools and checks the caller role against `roles.allowlist.json`.

The agent definitions under `.claude/agents/` use tool identifiers of the form:

```text
mcp__coursetools__<tool_name>
```

For example:

```text
mcp__coursetools__file_read
mcp__coursetools__task_tracker
```

The server expects a `role` argument on each tool call so the authorization check can return a clear error for denied calls.
