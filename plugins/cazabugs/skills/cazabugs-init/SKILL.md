---
name: cazabugs-init
description: Prepares this project for the bug agent chain, or updates it — creates docs/bugs/ with the protocol, the queue and an ENVIRONMENT.md filled in from how the project actually runs, and brings an older protocol up to the current version. Use when the user invokes /cazabugs-init, when they ask to install, set up or update cazabugs, when a bug agent stops because docs/bugs/ENVIRONMENT.md is missing, or when one reports "protocol outdated".
---

# Skill: cazabugs-init

You leave this project ready for the `bug-reporter → bug-detective →
bug-hunter → bug-auditor` chain. Runs **once per project**, and again when
the environment changes or the plugin brings a newer protocol.

The real work isn't copying files: it's **filling in `ENVIRONMENT.md`**. That
file is what lets an agent verify in the right direction — and, since 0.3.0,
along the right neighbors: two of every three returned fixes had broken a
path next door that nobody had told the hunter to check.

## Step 1: what's already there

```bash
head -1 docs/bugs/PROTOCOL.md; shasum -a 256 docs/bugs/PROTOCOL.md docs/bugs/ENVIRONMENT.md
```

- **No `docs/bugs/PROTOCOL.md`** → fresh install: steps 2 to 5.
- **First line is `<!-- cazabugs-protocol: 0.3.0 -->`** → up to date. Offer
  only to fill in or fix `ENVIRONMENT.md` (steps 3 and 4).
- **No marker, or a lower version** → update, below. Never stomp on it
  blind: it may carry the user's adjustments, with live dossiers next to it.

### Update

The templates as 0.2.0 shipped them (sha256):

| File | Hash |
|---|---|
| `PROTOCOL.md` | `47dc925cbb55b004512e92a75a0c4ddef66670bb4285abe31230f450f300bb19` |
| `ENVIRONMENT.md` | `5f1b9c735af2165876eb77a3cdc4b3dcd426af2b6a5745ae21a66b09ca699c23` |
| `QUEUE.md` | `5ba155e9506306c5e7528e782bda278db7ceaaa253b4972b8e46e2691e56c3a8` |

1. **`PROTOCOL.md`.** Hash matches: nobody touched it, replace it with the
   new template without asking. Hash differs: show the `diff` against the
   new template and ask before replacing. Whatever the project added of its
   own doesn't go back into the protocol: move it to `ENVIRONMENT.md`.
2. **`PRIORITY.md` and `GITHUB.md`**: copy them; they're new in 0.3.0.
3. **`QUEUE.md`** is never replaced: it's the project's data. Add a
   `Returns` column at the end of both tables (header and separator; `0` on
   the open rows) and the paragraph that explains it, from the template.
4. **`ENVIRONMENT.md`.** Hash matches: it was never filled in; replace it
   and go to step 3. Otherwise keep it and add what 0.3.0 reads from it —
   "Verify commands", "Regression axes", "How the counter-proof is done
   here" — filled in as step 3 says; move its browser notes under "If the
   project is web"; and if it passes 6 KB, move what's long to
   `ENVIRONMENT-<area>.md`.
5. **Dossiers are not migrated.** The agents read the old format as it is.

## Step 2: copy the protocol and the queue

From `templates/` (next to this file) into `docs/bugs/`, as-is: they're the
method, and they don't depend on the project.

- `PROTOCOL.md` — states, lanes, reading rules, closing criteria. Reference:
  the agents carry their own rules and don't read it on every run.
- `PRIORITY.md` — the priority scale and the dossier template; only the
  reporter reads it.
- `GITHUB.md` — the round trip with a GitHub issue; read only when a dossier
  has `github_issue`.
- `QUEUE.md` — the empty index.

If the project keeps its documentation elsewhere, ask where and use that
folder; then say so, because the agents look in `docs/bugs/`.

## Step 3: find out how the project runs

This is the part that matters. **Investigate first, ask second**: showing up
with three things figured out and one concrete doubt beats a questionnaire.

Look at whatever's there: `README.md`, `CLAUDE.md`, the package or task file,
`docker-compose.yml`, `Makefile`, `.env.example`, `.claude/launch.json`, the
CI config, and the startup scripts.

What you have to leave answered:

1. **Where it runs.** Addresses and ports, every piece.
2. **What must NOT be run**, with the reason: the commands that assemble
   everything tend to stay in the foreground —they hang the turn— and grab
   the ports the user already has open.
3. **How to get real data** for the screens that need an identifier. The
   exact command, tested.
4. **Verify commands.** Per area, a **targeted and quiet** one —one package
   or one folder, output cut to the failures— and the **full gate**, with how
   long it takes. Agents run the gate at most twice per run; everything else
   is the targeted one, so without it they run the whole suite a dozen times.
5. **Regression axes.** What a fix here has to be re-checked along: the
   platforms it ships on, its languages, text size and minimum width, time
   zones, deployment configurations. Take them from the build targets, the
   locale files, the CI matrix — and from the project's own closed bugs, if
   there are any: what a past fix broke is an axis. An axis that isn't
   written doesn't get tested.
6. **How the counter-proof is done here**: a test that fails without the
   fix, the old condition recreated live, or a revert in an exclusive
   worktree. The exact command.
7. **If the project is web**: keep that block and fill in breakpoints and
   routes. If it isn't, delete it.
8. **The gotchas.** What trips up whoever arrives new. Truly hunt for them.

**Verify what you write.** An address that doesn't answer, a command that
doesn't exist, or a made-up identifier is worse than leaving the blank: the
agent will take it as true. What you couldn't verify, write down as pending.

**Keep the core under 6 KB.** Every agent reads it on every run.

Ask the user only what you can't verify yourself: which services they bring
up, which ones must not be touched, and whether anything breaks easily.

## Step 4: the probe, if it's worth it

If the project has several pieces or data that must come out of an API, write
a short script that answers the **whole** environment at once —what's up,
routes, one real identifier— and record it under "Probe". An agent pays its
whole context on every turn, so ten loose questions cost ten times what one
probe does. Three details learned the hard way:

- Tell **down** apart from **up but compiling**. With `curl`, exit code 7
  means nobody's there and 28 means somebody's there but busy.
- Don't assume the machine: no absolute paths, no values from unversioned
  files. Derive the root from the script's own location.
- `ss` and `lsof` don't exist everywhere; `curl` does.

## Step 5: tell the user how it's used

Short, and with their part in it:

- How a bug comes in: they tell Claude, who hands it to the `bug-reporter`.
- That `/cazabugs:cazar BUG-NNN` runs the chain: a trivial bug costs two
  agents, the rest three, and it stops whenever a decision is theirs.
- That in a shared tree the `bug-hunter` **does not commit**: the fix stays
  for the auditor to test, and the commit is the user's call.
- That the environment is theirs to bring up, because the agents don't.
- And what was left half-done in `ENVIRONMENT.md`, if anything was.

## What you do NOT do

- **You don't fix bugs and you don't register any.**
- **Don't invent the contents of `ENVIRONMENT.md`.** A wrong map sends the
  agent, fully confident, to a place that doesn't exist.
- Don't edit `PROTOCOL.md` for this project. A different rule goes in
  `ENVIRONMENT.md`.
- Don't touch the dossiers.
- Don't install dependencies or bring up services to find things out.
