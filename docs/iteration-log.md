# Iteration Log

## Run 0 --- Tool-scope verification (pre-run check)

- Date: 2026-11-10
- Role tested: implementer
- Tool attempted: mcp__coursetools__task_tracker
- Expected: denied (task_tracker isn't in the implementer's tool grant)
- Result: no live call made — the harness wouldn't expose the tool to the implementer to begin with. Checked statically instead: `implementer.md` lists it under `disallowedTools`, and `mcp/roles.allowlist.json` grants it to no role at all, implementer included.
- Conclusion: the denial holds at the server's own allowlist, not just in the agent definition.

---

## Run 001 | 
- **Agent/Tool used:** 
- **Task:** 

### Rubric Scores:
| Dimension                           | Score (1-4) | Notes           |
| ----------------------------------- | ----------- | --------------- |
| PRD Fidelity                        |             |                 |
| Scope & Process Compliance          |             |                 |
| Accessibility & Integration Quality |             |                 |
| Total                               | / 12        | Pass threshold: |

### Measurements: (human only)
- Cycle time: 
- Review latency: 
- Cost per run: $ ( in /  out)

### Pass/Fail: 

### Observations

#### What worked


#### What failed


#### Fixes proposed:


#### Changes made:


---

<!-- 
## Run 002 | 
- **Agent/Tool used:** 
- **Task:** 

### Rubric Scores:
| Dimension                           | Score (1-4) | Notes           |
| ----------------------------------- | ----------- | --------------- |
| PRD Fidelity                        |             |                 |
| Scope & Process Compliance          |             |                 |
| Accessibility & Integration Quality |             |                 |
| Total                               | / 12        | Pass threshold: |

### Measurements: (human only)
- Cycle time: 
- Review latency: 
- Cost per run: $ ( in /  out)

### Pass/Fail: 

### Observations

#### What worked


#### What failed


#### Fixes proposed:


#### Changes made:

 -->