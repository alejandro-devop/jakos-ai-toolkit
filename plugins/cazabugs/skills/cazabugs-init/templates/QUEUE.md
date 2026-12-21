# Bug queue

Ordered by priority and, within the same priority, oldest first. This is what
the `bug-detective` reads to know what to take: **the first row in `reported`
state, top to bottom**.

The index rules for knowing *what's there*; the dossier (`BUG-NNN-*.md`)
rules for knowing *what's known*. The state rules live in
[PROTOCOL.md](PROTOCOL.md); this project's addresses and gotchas, in
[ENVIRONMENT.md](ENVIRONMENT.md).

`Returns` is how many times the auditor returned the fix. The auditor adds 1
each time and the count travels with the row when the bug closes: it's how
the chain gets measured without opening a dossier.

| ID | Priority | State | Area | Title | Reported | Returns |
|---|---|---|---|---|---|---|
| — | — | — | — | _No bugs in queue._ | — | — |

## Closed

| ID | Priority | Area | Title | Closed | Returns |
|---|---|---|---|---|---|
| — | — | — | _None yet._ | — | — |
