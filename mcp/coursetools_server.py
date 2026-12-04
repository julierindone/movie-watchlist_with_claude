"""MCP server backing this project's scoped-agent orchestration.

Each tool call is gated by a role-based allow-list loaded from
mcp/roles.allowlist.json, matching the tool grants declared in each
agent's definition under .claude/agents/.

Each tool expects a ``role`` argument so a caller can be checked against
that allow-list; a call from a role not on the list fails with an
authorization error. The server is deliberately small and its tools are
simulated rather than wired to real backends.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from mcp.server.fastmcp import FastMCP

SERVER_NAME = "coursetools"
mcp = FastMCP(SERVER_NAME)

ROOT = Path(os.environ.get("COURSETOOLS_ROOT", ".")).resolve()
ALLOWLIST_PATH = Path(os.environ.get("COURSETOOLS_ALLOWLIST", "mcp/roles.allowlist.json"))

DEFAULT_ALLOWLIST: dict[str, list[str]] = {
    "file_read": ["planner", "implementer", "reviewer", "tester", "orchestrator"],
    "file_write": ["implementer", "orchestrator"],
    "codebase_search": ["planner", "implementer", "reviewer"],
    "shell": [],
    "test_runner": ["tester"],
    "task_tracker": [],
    "web_search": ["researcher"],
}


def load_allowlist() -> dict[str, list[str]]:
    if ALLOWLIST_PATH.exists():
        return json.loads(ALLOWLIST_PATH.read_text(encoding="utf-8"))
    return DEFAULT_ALLOWLIST


ALLOWLIST = load_allowlist()


def authorize(tool_name: str, role: str) -> None:
    allowed_roles = ALLOWLIST.get(tool_name, [])
    if role not in allowed_roles:
        raise PermissionError(
            f"Authorization error: role '{role}' is not on the allow-list for {tool_name}. "
            f"Allowed roles: {allowed_roles or 'none'}."
        )


def safe_path(path: str) -> Path:
    candidate = (ROOT / path).resolve()
    if not str(candidate).startswith(str(ROOT)):
        raise ValueError(f"Path escapes the project root: {path}")
    return candidate


# Paths this tool must never WRITE to directly, regardless of role —
# enforced here, not by an agent's own instructions. .memory/reference is
# meant to be reached only through the retrieval server (which enforces
# classification ceilings this tool knows nothing about); .memory/knowledge
# is human-maintained and every subagent definition that reads it already
# says never to modify it; the storage database and audit log are meant to
# be reached only through the storage server (which enforces its own
# role-scoped read/write rosters and writes the audit trail this tool could
# otherwise read or tamper with).
WRITE_PROTECTED_PATHS = [
    ROOT / ".memory" / "reference",
    ROOT / ".memory" / "knowledge",
    ROOT / ".memory" / "storage.db",
    ROOT / ".memory" / "storage-audit.log",
]

# Paths this tool must never READ directly, regardless of role. Narrower than
# WRITE_PROTECTED_PATHS on purpose: .memory/knowledge is NOT listed here.
# Unlike .memory/reference (which carries a classification system enforced
# by the retrieval server), .memory/knowledge has no classification system of
# its own, and the retrieval server never indexes it at all — it only reads
# /memory/reference (see mcp/retrieval/SCHEMA.md). Blocking direct reads here
# would make these files unreachable through any tool, which directly
# contradicts agent definitions (e.g. implementer.md) that require reading
# them before writing or reviewing code.
READ_PROTECTED_PATHS = [
    ROOT / ".memory" / "reference",
    ROOT / ".memory" / "storage.db",
    ROOT / ".memory" / "storage-audit.log",
]


def is_protected(candidate: Path, protected_paths: list[Path]) -> bool:
    return any(candidate == p or p in candidate.parents for p in protected_paths)


def deny_protected(path: str, candidate: Path, protected_paths: list[Path]) -> None:
    if is_protected(candidate, protected_paths):
        raise PermissionError(
            f"'{path}' is reachable only through the retrieval or storage MCP "
            "server, not this tool — no role may bypass those servers to read "
            "or write it directly."
        )


@mcp.tool()
def file_read(role: str, path: str) -> str:
    """Read a UTF-8 text file from the project root."""
    authorize("file_read", role)
    target = safe_path(path)
    deny_protected(path, target, READ_PROTECTED_PATHS)
    if not target.exists() or not target.is_file():
        raise FileNotFoundError(path)
    return target.read_text(encoding="utf-8")


@mcp.tool()
def file_write(role: str, path: str, content: str) -> str:
    """Write a UTF-8 text file under the project root."""
    authorize("file_write", role)
    target = safe_path(path)
    deny_protected(path, target, WRITE_PROTECTED_PATHS)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    return f"Wrote {path} ({len(content)} bytes)."


@mcp.tool()
def codebase_search(role: str, query: str, root: str = ".", max_results: int = 20) -> list[dict[str, Any]]:
    """Search text files under the project root for a query string."""
    authorize("codebase_search", role)
    search_root = safe_path(root)
    results: list[dict[str, Any]] = []
    ignored_dirs = {".git", "node_modules", ".venv", "__pycache__"}

    for path in search_root.rglob("*"):
        if len(results) >= max_results:
            break
        if any(part in ignored_dirs for part in path.parts):
            continue
        if is_protected(path, READ_PROTECTED_PATHS):
            continue
        if not path.is_file():
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        line_matches = []
        for number, line in enumerate(text.splitlines(), start=1):
            if query.lower() in line.lower():
                line_matches.append({"line": number, "text": line.strip()})
                if len(line_matches) >= 3:
                    break
        if line_matches:
            results.append({"path": str(path.relative_to(ROOT)), "matches": line_matches})
    return results


@mcp.tool()
def shell(role: str, command: str) -> str:
    """Simulate a shell command; does not execute arbitrary commands."""
    authorize("shell", role)
    return f"Simulated shell command only; nothing executed: {command}"


@mcp.tool()
def test_runner(role: str, suite: str = "default") -> str:
    """Return a placeholder test result for the requested suite."""
    authorize("test_runner", role)
    return f"PASS: placeholder test suite '{suite}' completed successfully."


@mcp.tool()
def task_tracker(role: str, ticket_id: str, status: str = "done", note: str = "") -> str:
    """Simulate updating a shared work ticket."""
    authorize("task_tracker", role)
    return f"Ticket {ticket_id} updated to {status}. Note: {note or 'No note provided.'}"


@mcp.tool()
def web_search(role: str, question: str) -> dict[str, Any]:
    """Return a deterministic, canned research answer (not a real web search)."""
    authorize("web_search", role)
    return {
        "answer": "For CSV output, double quotes inside a field should be escaped by doubling them, and fields containing commas, quotes, or line breaks should be wrapped in double quotes.",
        "key_facts": [
            "Use comma-separated headers and rows.",
            "Quote fields containing commas, quotes, or newlines.",
            "Escape embedded double quotes as two double quotes.",
        ],
        "sources": [
            "RFC 4180 common CSV format conventions",
            "Spreadsheet-compatible CSV escaping behavior",
        ],
        "question": question,
    }


if __name__ == "__main__":
    mcp.run()
