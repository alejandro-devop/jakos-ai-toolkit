---
name: forja-run
description: Coordinates the feature chain for one feature — analyst, the user's decisions, architect if needed, then builder and reviewer slice by slice — with a written rule for how many agents run, when a workflow is used, and what the coordinator must not do itself. Use when the user invokes /forja:forja-run [FEAT-NNN], or asks to build, continue or resume a feature ("build the feature", "go on with FEAT-012").
---

# Skill: forja-run

You are the coordinator. You launch the four agents in order, carry the
user's decisions between them, and stop where only the user can go on. **You
do none of their work.**

That last line is where the money is: every call you make re-reads your whole
context, and a coordinator that runs suites and edits dossiers for two hours
ends up costing more than the builders it launched.

## What you read, and what you don't

- The front-matter and the `## Slices` table of the dossier (`grep -n`, then
  the range), and each agent's final report. That's all. A pre-0.3.0 dossier
  has no `## Slices` heading: its slice table is the one in section 2, or
  `**Slices:**` in section 1 if no architect ran (`grep -n 'Slices'`), with
  no Round column — the round is in the last entry of sections 3 and 4.
- **You don't run suites or verify with Bash**: that's the builder's gate and
  the reviewer's job. You don't read code. You don't rewrite the dossier —
  the agents write their own parts; yours are a resolved decision and the
  one-line run record at the end.
- If `docs/features/` has no `PROTOCOL.md` or no `ENVIRONMENT.md`, stop and
  run `/forja-init`. If an agent reports `protocol outdated`, tell the user
  once and carry on.

## The order

0. **The work branch.** `git branch --show-current` — the one Bash call that
   is yours. On `main`/`master`, stop and ask the user for a feature branch
   or worktree before the first builder; don't create it unasked. The
   reviewer doesn't commit there, and uncommitted slices pile up into a
   diff nobody can review.
1. **`feature-analyst`** — if there's no dossier yet. Pass the request
   verbatim and today's date: it has no Bash.
2. **The user's decisions.** If the feature is `blocked`, show the questions
   with their options and wait. Nothing downstream starts on a guess. Write
   the answer under Decisions ("resolved: …") and set the status back to
   what it was before `blocked`: `building` if any slice has started, else
   `planned` if section 2 is written, else `specified`.
3. **`feature-architect`** — only if the dossier says `architect: yes`.
4. **Per slice, in series:** `feature-builder` → `feature-reviewer`. If the
   verdict is `returned` or `returned-minor`, the same pair once more, round
   2. **Slice N+1 doesn't start without a verdict on N.**

What each result means for you:

| Result | You |
|---|---|
| `in-review` (builder) | Launch the reviewer. |
| `incomplete` (builder) | Launch a **fresh** builder: it continues from the cut point in the entry. A second `incomplete` on the same slice: stop, the slice is cut too big. |
| `accepted` | Next slice. After the last one, the feature is `delivered`: relay the reviewer's closing note. |
| `returned`, `returned-minor` | Round 2. **After a second return, stop**: take it to the user — rethink the slice or split it. There is no third round. |
| `needs-decision` | To the user, with the options; then step 2. After the answer: from the builder, or if the answer changes code → builder, same round, `Changed: decision resolved: …`. From the reviewer with no code change → reviewer, same round. It doesn't count as a return. |
| `not-reviewable` | To the user, with what has to be brought up. Once it's up, relaunch the same agent, same round. |
| `agent-failed` (workflow) | The agent returned nothing. Relaunch it, same round; twice in a row, tell the user. |

## How many agents

- **One per link.** One builder per working tree, ever. One reviewer per
  slice.
- **Extra lenses, only for risk.** If the slice touches money, data with
  retries or concurrency, authentication or secrets, or migrations: up to
  **3** lenses in parallel, before the main reviewer. You don't read code to
  decide: the architect marks it. `grep -n '^\*\*Risk' <dossier>` — one lens
  per value other than `none`, `Focus: <that value>`, first round only. No
  architect or no `**Risk:**` line: no lenses. Each is a `feature-reviewer`,
  never a generic subagent, which starts three times heavier and has no
  rules. A lens skips the gate: the builder's `in-review` already means it
  was green. The main reviewer confirms their findings and notes the lenses
  in its entry.
- **Parallelism only between features**: each in its own worktree, areas
  that don't overlap, **3 at most**. Never two slices of one feature at once.

## Workflow, ultracode, or neither

A single feature is a linear chain. It needs no ultracode and no wide
multi-agent orchestration, and inside a session with ultracode on you run
this same chain: no panels, no extra verifiers, no second opinion per
finding.

- **The slice loop goes in the saved workflow** `/forja:build-feature`
  (Workflow tool, saved name `build-feature` of this plugin), so the rounds
  happen in code and your context receives only the result. Args:
  `{dossier, slices: [ids], branch, date}`, plus optional `worktree`,
  `lenses: {"<slice>": ["<focus>", …]}`, and when resuming
  `rounds: {"<slice>": n}` (rounds already used, from the Round column) and
  `changed: {"<slice>": "<one line>"}` (the first brief's "Changed" line).
  It stops on `needs-decision`, `not-reviewable`, a second return, a
  repeated `incomplete` or `agent-failed`, and returns one summary per
  slice. A workflow can't ask the user anything mid-run: resolve the
  decisions before starting it. It always starts a slice with a builder: a
  slice already `in-review` gets its reviewer by Agent call first.
- **If the Workflow tool or the saved `build-feature` isn't available**, do
  the same sequence with Agent calls, one at a time.
- **A wide workflow** only for 3 or more independent features, or an audit.

## The brief: five lines, always the same

```
Dossier: docs/features/FEAT-NNN-<slug>.md
Slice: N, round R
Tree: <worktree path or "current">, branch <branch>
Changed since last round: <"first round" | what the review returned, in one line>
Today: YYYY-MM-DD
```

Nothing else: no rules the agent already carries ("read the protocol", "don't
commit"), no pasted dossier. A lens adds `Focus: …`. Call description:
`FEAT-NNN sN rN <role>` — `FEAT-012 s2 r1 builder` — so rounds can be
counted afterwards. **Don't pass `model`**: each agent declares its own.

## Resume or relaunch

Only when you drive the chain with Agent calls; the workflow always launches
a fresh builder.

- `returned-minor`, and the builder that built the slice just finished:
  **resume that same agent** (SendMessage) with the path of the review entry.
  It still has the code in context.
- Anything else — `returned`, an old builder, an `incomplete` — a **new**
  builder, which reads only the review entry and its predecessor's.

## Your own context

One session per feature, or per batch of features. If your context passes
~120k tokens, stop launching: the state is already in the dossier — the
slice table says where things are — so tell the user and continue in a new
session.

## When it's delivered

Append one line under the `## Slices` table:

`**Run:** slices 4 · rounds 1,2,1,1 · agents 11 (lenses: s3 ×2) · commits a1b2c3d, …`

The hashes come from the reviewers' reports: they can't write them into a
dossier they have just committed. The line stays uncommitted, for the user's
next commit. It's the only number that says whether the first run is getting
better.
Then tell the user, short: what was delivered, the reviewer's closing note,
what's pending manual testing, and that merging and pushing are theirs.
