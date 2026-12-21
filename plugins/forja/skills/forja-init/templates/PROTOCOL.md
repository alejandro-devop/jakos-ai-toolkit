<!-- forja-protocol: 0.3.0 -->
# Feature protocol

Reference for the chain `feature-analyst` → `feature-architect` →
`feature-builder` → `feature-reviewer`. **Agents don't read this at
start-up**: each one carries its own rules, and its agent file wins over an
older copy of this one. Open it the first time, or in doubt.

Rules that belong to this repository go in `ENVIRONMENT.md`, never here:
`/forja-init` replaces this file when the plugin updates.

## Where a feature lives

Everything under `docs/features/`:

| File | What it is | Cap |
|---|---|---|
| `BOARD.md` | The index: one row per feature. | 200 chars per row |
| `FEAT-NNN-<slug>.md` | The dossier: front-matter, 1 (request and criteria), 2 (plan), `## Slices` table. | ~15 KB |
| `FEAT-NNN/slice-N.md` | Builder and reviewer entries for that slice, one per round. | builder 3 KB; reviewer 2 KB accepting, 3 KB returning |
| `FEAT-NNN/evidence/` | Long literal outputs. Nobody reads it by default. | — |
| `TEMPLATE.md` | The dossier template. Only the analyst reads it. | — |
| `LESSONS.md` | One line per failure class this repository already paid for. | 3 KB |
| `ENVIRONMENT.md` | How this project runs and gets verified. Here or in `docs/bugs/`: only one. | 8 KB core |

`NNN` is the highest existing + 1, listed right before writing.

**Dossiers from before 0.3.0** keep sections 1–4 in a single file. They are
not migrated: agents keep appending to sections 3 and 4 there, under the same
caps and rules, and use the slice table of section 2 (section 1 if no
architect ran).

## The two cuts

**What is the smallest thing that's already useful to someone?** That's slice
1. A slice is vertical — it works end to end and someone can use it — closes
at most 6 criteria and touches only the files its plan lists. Eight slices
is two features.

**Does this introduce a new concept, or hang off one that already exists?**
What hangs off skips the architect: analyst → builder → reviewer. `architect:`
takes `yes` or `no` with its reason in one line. When in doubt, `yes`.

## States

Of the **feature** — `status:` in the front-matter, and its row in `BOARD.md`:

| State | Set by | Means |
|---|---|---|
| `requested` | user | Told; nobody has sorted it yet. |
| `specified` | analyst; coordinator after the user's answer | Section 1 written. No user decision open. |
| `blocked` | analyst, architect, builder or reviewer (`needs-decision`) | A user's decision is missing; the question and its options are in the dossier. Nobody builds. |
| `planned` | architect | Section 2 written: paths, reference, per-slice blocks. |
| `building` | builder | Some slice is being worked. After `blocked`, the coordinator sets back the state it had. |
| `delivered` | reviewer | Every slice `accepted`. |
| `discarded` | user | Not happening; the why is written down. |

Of each **slice** — the `## Slices` table, with its round and whether it's
committed:

| State | Set by | Means |
|---|---|---|
| `pending` | analyst, architect | Not started. |
| `building` | builder | In progress, or stopped at a checkpoint. |
| `in-review` | builder | The delivery gate passed: every criterion of the slice has evidence. Uncommitted. |
| `returned` | reviewer | Didn't pass. Back to the builder with every blocker listed. |
| `accepted` | reviewer | Passed, and committed on the work branch. |

## Outcomes and verdicts

The builder ends with `in-review`, `incomplete` (checkpoint: a fresh builder
continues from its entry), `needs-decision` or `not-reviewable`.

The reviewer ends with `accepted`, `returned` (substantive defect),
`returned-minor` (closed list of findings, each with `file:line` and its
test), `needs-decision` (a user's decision is missing: the feature goes
`blocked`) or `not-reviewable` (the environment prevents checking).
**Neither is a return**: no round of building fixes them. Once the user
answers or the environment is up, the same round resumes.

## Returns

- The reviewer runs the full gate first, looks for the same defect in the
  sibling paths, and lists **every** blocker in that round, each with its
  class and a probe that reproduces it. A new class adds a line to
  `LESSONS.md`.
- The builder reads only that review entry and its own, fixes the whole
  class, writes the reproducing test first, runs the gate, touches nothing
  else, and adds a `Round N` entry.
- The second review covers the defect, its siblings and the delta — after
  `returned-minor`, only the fix's diff, its test and the gate.
- **Two rounds at most.** A second return of the same slice stops the chain
  and goes to the user: rethink it or split it.

## Commits

The builder never commits. The reviewer commits each slice when it accepts
it — that slice's files, its dossier files and `BOARD.md`, by explicit path,
as `FEAT-NNN sN: <what it does>`, on the work branch; never on
`main`/`master`, never a push. It writes first and commits last, so the tree
ends clean: the hash goes in its report, not in the table. Merging and
pushing are the user's.

## Reading and writing

An agent pays its whole context on every call.

- Never read a dossier, `BOARD.md` or a long `ENVIRONMENT.md` whole. Locate
  with `grep -n '^## \|^### '` and read by range; start-up reads go in one
  message, in parallel.
- `BOARD.md`: `grep -n 'FEAT-NNN'`, read that line, edit that line. History
  goes in the dossier. Delivered rows may move to `BOARD-archive.md`.
- Edit with `Edit`, not with heredocs through Bash.
- Test output filtered (`| tail -n 40`, failures only). In an entry, only the
  command's final line; the rest goes to `evidence/`.
- The full gate runs at most twice per run; everything else is a directed
  check. The same check failing twice in a row: stop and report.
- If the project has a graph (`graphify-out/`), relational questions — who
  else uses this, are these two connected — are one query, not many greps.

## Orchestration

The full rule is the `forja-run` skill. In short: one agent per link; slices
in series, and slice N+1 doesn't start without a verdict on N; one builder
per working tree; one reviewer per slice, with up to 3 extra lenses only when
the slice touches money, data with retries or concurrency, authentication or
secrets, or migrations. Parallelism only between features, each in its own
worktree, three at most.

## Always

- **You don't start or stop services.** If something is down, say so.
- **`ENVIRONMENT.md` isn't modified by agents.** If it's missing in both
  places, stop and ask for `/forja-init`.
- **Never `git stash`, `git checkout --` or anything that reverts the tree**;
  no `git add .`, no broad `pkill`. Other sessions may share the tree.
- **What's behind a login stays closed.** No credentials, ever: it's
  delivered as manual test steps. Same for what only happens on a real
  device.
- If you're missing a tool to do this right, stop and say so: an improvised
  workaround delivers a weak check without anyone noticing.
