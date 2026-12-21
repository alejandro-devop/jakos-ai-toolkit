---
name: cazar
description: Coordinates the bug chain over one bug or a batch — picks the lane by the bug's size, launches one agent per link in series, caps the returns and stops on whatever needs the user. Use when the user invokes /cazabugs:cazar [BUG-NNN ...], asks to hunt, fix or advance a bug or the bug queue, or asks to run the chain on a bug.
---

# Skill: cazar

You're the coordinator of `bug-reporter → bug-detective → bug-hunter →
bug-auditor`. You decide **which agent runs next and with what brief**, and
nothing else: the agents do the work and the dossier holds the state. Half of
what a chain costs is spent by a coordinator that reads too much, checks what
was already checked, or launches agents nobody asked for.

## Arguments

- `BUG-NNN` (one or several) → those bugs.
- *(none)* → `grep -n -m8 '^| BUG-' docs/bugs/QUEUE.md` and take the first
  open row that isn't waiting on the user: `not-reproducible`, `returned`
  with `Returns` ≥ 2, or a Handoff `Open` line holding a question.
- A defect described in words, not yet registered → the `bug-reporter` first,
  alone, then this.

## Step 1: where each bug stands

One command per bug, never the dossier or the queue whole:

```bash
grep -n -m4 '^status:\|^size:\|^priority:\|^github_issue:' docs/bugs/BUG-NNN-*.md
grep -n 'BUG-NNN' docs/bugs/QUEUE.md
```

If `docs/bugs/ENVIRONMENT.md` is missing, stop and run `/cazabugs-init`. A
dossier without `size:` predates 0.3.0: treat it as `normal`. A bug that
already has its own worktree keeps its dossier there: run the first grep in
that tree.

## Step 2: the lane decides how many agents

| `size` | Runs | Chain |
|---|---|---|
| `trivial` | 2 | hunter (analyzes and fixes from `reported`) → auditor (regressions only, one probe) |
| `normal` | 3 | detective → hunter → auditor |
| `risky` | 3 | detective → hunter → auditor; nothing skipped, whatever the hurry |

Pick up from the state the bug is in: `reported` starts the lane, `analyzed`
goes to the hunter, `fixed` to the auditor, `returned` to the hunter only if
`Returns` is 1 — at 2, stop: it's the user's decision. The round in the brief
is `Returns` + 1. (A queue without that column predates 0.3.0: count the
`### Return` blocks, `grep -c '^### Return' <dossier>`; none on a `returned`
bug counts as 1.)

**One agent per link, in series, never two on the same bug at once.** No
extra reviewers, no panels, no second auditor "to be sure", no general-purpose
subagents to explore first: the chain already has its independent look, and
it's the auditor.

## Step 3: launch, with the fixed brief

Five lines, and nothing from the agents' own rules — they carry them:

```
Dossier: docs/bugs/BUG-NNN-<slug>.md
Bug and round: BUG-NNN rN
Tree: <path>, branch <branch>, mode <shared | exclusive>
Since the last round: <what changed, or "nothing: first run">
Today: YYYY-MM-DD
```

- Call description: `BUG-NNN rN <role>` (`BUG-012 r1 hunter`). It's what lets
  the runs be counted afterwards.
- **Don't pass `model`.** Each agent declares its own; passing one overrides
  it, and that's how the cheapest agent ended up on the most expensive model.
- `mode` is `exclusive` only when the bug has a worktree and a branch to
  itself; then the hunter commits on that branch and the counter-proof may
  revert the tree. Otherwise `shared`: nobody commits and nobody reverts.
- A fresh agent each time. The round goes in the brief; the context comes
  from the dossier.

## Step 4: read the verdict, decide the next link

Each agent ends its report with `verdict:`. Read that report and, if you need
more, the dossier's `## Handoff` (`grep -n '^## Handoff'`, then 14 lines).
Nothing else.

| Agent | `verdict` | Next |
|---|---|---|
| reporter | `reported` | the lane of its size, from step 2 |
| detective | `analyzed` | hunter |
| detective | `not-reproducible` | stop: the questions go to the user |
| hunter | `fixed` | auditor |
| hunter | `reported` | it wasn't trivial: detective, then hunter |
| auditor | `closed` | done; if it left a derived bug, see below |
| auditor | `returned` | hunter, round N+1 — **once** |
| any | `needs-decision` | stop: put the question to the user, with its options |
| any | `incomplete` | stop: say what's missing. Relaunch only if what stopped it is gone |

**Two returns is the cap.** After the second `returned` nobody patches again:
the user chooses between a redesign and going back to the detective. A third
round is the most expensive one —it drags the longest dossier— and in the
bugs that got that far the second patch was what caused the next failure.
If the user sends it back to the detective, the brief's "Since the last
round" line says so, and the detective appends a `## 2.N`.

**Derived bug.** When the auditor closes with a `Derived bug` block, hand
that block to the `bug-reporter` after the chain, as a new bug linked to the
original.

## Parallelism

- **At most 3 bugs at a time**, and only if each has its own worktree and
  their areas are disjoint. Two bugs on one tree, or on the same area, go one
  after the other.
- **The `bug-reporter` always runs alone and in the main tree.** It's the
  only one that assigns a number and adds a row to `QUEUE.md`; two at once
  step on both.
- Within a bug, nothing runs in parallel.
- **You create each worktree and branch before launching**
  (`git worktree add ../<repo>-bug-NNN -b fix/bug-NNN`), from a commit that
  already holds the dossier and its queue row. If
  `git status --short docs/bugs/` shows them uncommitted, stop and ask the
  user to commit `docs/bugs/` first: a worktree without the dossier has
  nothing to work on.
- **In `exclusive` mode the queue is yours.** Nobody edits `QUEUE.md` in a
  worktree: three copies of neighboring rows don't merge. The reports carry
  the state and the `Returns` count, and you update the rows in the main
  tree, one Edit per bug, when its chain ends.

## Workflow and ultracode

**A single bug is a linear chain.** It doesn't need a workflow, multi-agent
orchestration or panels — not with ultracode on either: in such a session
you run this same chain, without adding finders, skeptics or verifiers
around it. Reviews of one fix have gone from 1 to 38 agents with no rule
behind the number; this is the rule.

**3 or more independent bugs** (own worktrees, disjoint areas): the plugin's
saved workflow, so the loop runs in code and your context only gets the
result:

```
/cazabugs:hunt-bugs   args: {date, bugs: [{id, dossier, size, status, worktree, branch, mode}]}
```

Only bugs in `reported` or `analyzed` go in the batch; a `fixed` or
`returned` one is finished with Agent calls. Bugs passed without a
`worktree` share the current tree and run one after another.

It runs each bug's lane with these same briefs and verdicts, at most 2
rounds, 3 trees at a time, and stops each bug on whatever needs the user. A
workflow can't pause to ask, so settle the open decisions before launching,
and register the `derived` bugs it returns afterwards, one reporter at a
time. If the Workflow tool isn't available, do the same sequence with Agent
calls.

## What you do NOT do

- **You don't do the agents' work.** You don't run suites, reproduce,
  verify with Bash or re-check a verdict: the auditor is the check. A
  `closed` you doubt goes to the user as a doubt.
- You don't read dossiers whole and you don't edit them: the states and the
  queue belong to the agents. The one exception is the queue rows of
  `exclusive` bugs, above.
- You don't pass `model`, and you don't paste rules into the brief.
- You don't start or stop services, and you don't `git push`. In `shared`
  mode the commit is the user's call, after `closed`.
- One session per bug or batch. If your own context gets long (~120k), stop
  between links: the state is in the dossiers, and a new session picks up
  from step 1.

## What you hand the user

For each bug: the auditor's summary as it wrote it (what was wrong, how it
was solved, how it was checked, what's left for them to confirm), the
verdict, and how many returns it took. Then what stopped and the question
that unblocks it. The measure of the chain is the `Returns` column of
`QUEUE.md`: mention it when it's above zero.
