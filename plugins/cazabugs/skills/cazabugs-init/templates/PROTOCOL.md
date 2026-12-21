<!-- cazabugs-protocol: 0.3.0 -->
# Bug protocol

Reference for the chain `bug-reporter → bug-detective → bug-hunter →
bug-auditor`. Each agent carries its own rules and does **not** read this at
startup: only the first time in a project, or when in doubt. Where they
disagree, the agent wins. This project's own rules go in `ENVIRONMENT.md`.

## Where a bug lives

| Path in `docs/bugs/` | What it is | Who reads it |
|---|---|---|
| `QUEUE.md` | One row per bug, by priority, then age. | Your own row, found with `grep -n` |
| `BUG-NNN-<slug>.md` | The dossier: front-matter, `## Handoff`, four sections | Handoff first; rest by range |
| `attachments/BUG-NNN/` | Long literal output | Nobody by default |
| `PRIORITY.md` | Priority scale and dossier template | The reporter only |
| `GITHUB.md` | The round trip with a GitHub issue | Only if the dossier has `github_issue` |
| `ENVIRONMENT.md` | What can't be deduced from the code | Everyone, at startup |

Only the reporter assigns a `BUG-NNN` and adds a row, in series and in the
main tree: two at once step on each other's number.

## States

```
reported ──▶ analyzed ──▶ fixed ──▶ closed
    │            │           ▲
    │            │           └── returned ◀── (audit failed)
    │            └──▶ not-reproducible
    └──▶ discarded
```

| State | Who sets it | What it means |
|---|---|---|
| `reported` | reporter | Described, prioritized and sized. Nobody has confirmed it. |
| `analyzed` | detective | Reproduced, root cause located, scope enumerated, fix proposed. |
| `not-reproducible` | detective | What was tried is written down, with the questions that unblock it. |
| `fixed` | hunter | Changed, proven against the neighbor matrix, final gate green. |
| `returned` | auditor | The fix didn't pass. Goes back to the hunter with a `Return N` block. |
| `closed` | auditor | Tested in everything testable here; the rest is written. |
| `discarded` | user | Not a bug, or it won't be fixed. The why is written. |

Every agent ends its report with `verdict:` and the state it left, or
`needs-decision` (it stopped on a question for the user) or `incomplete` (it
stopped early; the Handoff says what's missing).

## Size: the lane

| `size` | When | Chain |
|---|---|---|
| `trivial` | The report already points at the place; one file, ≤ 30 lines; no data, auth, concurrency or shared component | hunter straight from `reported`, then a one-probe audit |
| `normal` | Everything else | detective → hunter → auditor |
| `risky` | Data, auth, concurrency or shared code | Same chain, nothing skipped |

P0 and data bugs are never `trivial`. The reporter sets it, the detective
corrects it, and a hunter that finds a `trivial` isn't one sets `normal` and
leaves it `reported`.

## Reading rules

- Locate with `grep -n`, read by range. Never the whole dossier or the whole
  queue; startup reads go in one message, in parallel.
- `## Handoff` (≤ 12 lines) is read first; each agent rewrites its own
  lines. Then: detective, section 1; hunter, section 2; auditor, section 3.
- Sections are capped: 1 ≤ 40 lines, 2 and 3 ≤ 60, 4 ≤ 40; in the trivial
  lane 2 and 3 take 5 lines each. Long output goes to `attachments/`; the
  dossier keeps its final line.
- Rounds are appended as `## 3.N` and `## 4.N`. Nobody rewrites another's.
- Dossiers from before 0.3.0 have no Handoff and aren't migrated: read their
  summaries, append with these caps.

## Closing criteria

What the auditor asks, so the hunter answers it before `fixed`:

1. **Is the counter-proof written, with literal output, and valid?** The bug
   comes back without the fix and goes away with it.
2. **Does it still appear** through an independent path, and at every site of
   the detective's enumerated `Scope`? The class gets fixed, not the case.
3. **Did it break anything?** Each touched path and each consumer of the
   `Blast radius`: a retry or second time in a row, every axis of
   `ENVIRONMENT.md`'s "Regression axes", old or cached data.

The auditor's exits: `closed`; `returned` (the bug persists, the fix doesn't
attack the cause, or a regression of equal or higher priority); `closed` with
a derived bug (a lower-priority regression off the main path, registered by
the reporter as a new `size: trivial` bug linked to this one).

## Returns

- The auditor lists everything in that one return, in a `### Return N` block
  of ≤ 10 lines, and adds 1 to `Returns`.
- The hunter reads only that block and its own section, and fixes only what's
  listed.
- The re-audit covers the returned points plus the neighbor matrix of the
  delta, nothing else.
- **Two returns is the cap.** At the second, the hunter stops and the user
  chooses between a redesign and going back to the detective.

## Two modes

The brief names the mode; `shared` if it doesn't.

- **`shared`** — several sessions on one working tree. Nobody commits or
  reverts the tree (`git stash`, `git checkout --`): the counter-proof
  is a test that fails without the fix, or the old condition recreated live.
  No `git add .`.
- **`exclusive`** — one bug in its own worktree and branch. The hunter
  commits the fix on that branch, the auditor its dossier edits; the
  counter-proof may use `git stash` or `git apply -R`. Never on the main
  branch, never `git push`. Nobody edits `QUEUE.md` in the worktree: the
  coordinator updates the rows in the main tree, from the agents' reports.

## Stops

- The full suite runs at most twice per run: a baseline if needed, and the
  final gate. The rest are targeted commands, output filtered
  (`| tail -n 40`).
- The same check failing twice in a row: stop and report.
- Nobody starts or stops services or types credentials. A real device or
  a login becomes manual steps for the user.

## Orchestration

`/cazabugs:cazar` holds it: one agent per link, in series; at most 3 bugs at
once, in distinct worktrees and disjoint areas; one bug is never a workflow.
