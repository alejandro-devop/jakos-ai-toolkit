---
name: forja-init
description: Prepares this project for the feature agent chain — creates docs/features/ with the protocol, the dossier template, the lessons file and the board, and leaves ENVIRONMENT.md settled, reusing whatever already exists. Also updates a project whose protocol predates this plugin version. Use when the user invokes /forja-init, when they ask to install, configure or update forja, or when a feature agent reports "protocol outdated" or stops because ENVIRONMENT.md is missing.
---

# Skill: forja-init

You leave this project ready for the `feature-analyst → feature-architect →
feature-builder → feature-reviewer` chain. It runs **once per project**, and
again when the environment changes or the plugin updates.

The real work isn't copying files: it's **leaving `ENVIRONMENT.md` settled**.
That file is what makes an agent verify in the right direction instead of
spending half an hour trying invented ones.

## Step 1: is it already there? Then update, don't reinstall

Read the first line of `docs/features/PROTOCOL.md`.

- **No file:** fresh install. Go on to step 2.
- **`<!-- forja-protocol: 0.3.0 -->`:** current. Offer to review only
  `ENVIRONMENT.md` (step 2), and stop there.
- **No marker, or a lower version:** update, in this order.
  1. `shasum -a 256 docs/features/PROTOCOL.md` (or `sha256sum`). If it is
     `1a9839258c8685c770cb8fc7a6513e1f9bb18809d247dcfb359499f13d79b3aa`, it's
     the untouched 0.2.0 template: replace it with `templates/PROTOCOL.md`.
  2. Any other hash means local changes. **Don't stomp on them**: show the
     user the diff against the new template and ask. What this repository
     really needs to keep goes in `ENVIRONMENT.md` — the protocol is the
     method and gets replaced on every update.
  3. Copy `templates/TEMPLATE.md` and `templates/LESSONS.md` if they're
     missing. Never overwrite a `LESSONS.md` that has lines.
  4. `ENVIRONMENT.md` is never replaced. Check whether it has "Verify
     commands", "Regression axes" and "Cross-cutting guarantees"; if not,
     propose them filled in from what the project really runs (step 4) and
     add them with the user's yes. If it's over 8 KB (`wc -c`), propose what
     to move to `ENVIRONMENT-<area>.md`.
  5. `BOARD.md` and the dossiers are the user's: don't touch them. If the
     board is over ~20 KB, say so: rows should be 200 characters and the
     delivered ones can move to `BOARD-archive.md`. Existing dossiers are not
     migrated; the agents handle the old format.
  6. Then go straight to step 6. Steps 2, 3 and 5 are for a fresh install —
     step 3 never runs over existing files — and step 4 only for what point
     4 above needs.

## Step 2: ENVIRONMENT.md — before anything else, look for it

**This is the step where things break if you rush.** In order:

1. **Does `docs/bugs/ENVIRONMENT.md` exist?** Then this project already runs
   the bugs chain and that file **is in use**. Don't copy it, don't move it,
   and **don't modify it**: the feature agents find it on their own.

   Read it and check it's still true. If it's missing something features need
   — the areas, the live patterns, the verify commands, the regression axes —
   **tell the user and let them decide** whether to extend it.

2. **Does `docs/features/ENVIRONMENT.md` exist?** Fix it if needed.

3. **Neither exists?** Create it at `docs/features/ENVIRONMENT.md` from
   `templates/`, and go on to step 4 to fill it.

If you find **both**, say so: one has to be deleted. Two maps drift apart,
and the wrong one sends someone to a place that doesn't exist.

## Step 3: copy the method

From `templates/` (next to this file) to `docs/features/`:

- `PROTOCOL.md` — states, file layout, returns, orchestration. Goes as-is.
  Agents don't read it at start-up; it's the reference.
- `TEMPLATE.md` — the dossier template the analyst copies.
- `LESSONS.md` — the failure classes; starts empty.
- `BOARD.md` — the empty index.

If the project keeps its documentation elsewhere, ask where and use that
folder; then say so, because the agents look in `docs/features/`.

## Step 4: find out how the project runs

Only if you had to create or extend an `ENVIRONMENT.md`. **Investigate first,
ask after**: showing up with three things figured out and one concrete
question is worth more than a questionnaire.

Look at, depending on what's there: `README.md`, `CLAUDE.md`, `package.json`
(or the equivalent task file), `docker-compose.yml`, `Makefile`,
`.env.example`, `.claude/launch.json`, the CI configuration and the startup
scripts.

What you have to leave answered:

1. **What addresses it runs on**, every piece.
2. **What must NOT be run.** The commands that mount everything tend to stay
   in the foreground — they hang the turn — and take what the user already
   has open. Name them, with the reason.
3. **The areas** — this repository's packages or layers. It's the `area:`
   field of every dossier; without the list, every agent invents its own.
4. **The verify commands.** One directed, quiet command per area, and the
   full gate. **Run them**: the builder ends on the gate and the reviewer
   starts on it, so a wrong one fails every slice. If the gate takes
   minutes, say how long.
5. **The regression axes**: the platforms it ships to, languages, font size,
   minimum width, time zone, roles — the ones that are real here. Slices get
   returned for the axis nobody tried.
6. **The cross-cutting guarantees**: what every feature must honor without
   being asked. Ask the user; propose the ones the code already enforces.
7. **How to get real data** for detail screens, as an exact, tested command.
8. **The live patterns**, if known: the reference listing, the reference
   form. It saves the architect half of its exploration.
9. **Whether there's a project graph.** Check `graphify-out/graph.json` and
   `graphify hook status`. Note it exactly as it is, and **don't build it
   yourself**.
10. **The gotchas.** Actually hunt for them: a host in the config that looks
    like the site's and is the API's; an unversioned environment file that
    differs on every machine; a server that takes so long to compile it
    looks like it's off.

**Check what you write.** An address that doesn't respond or an invented
identifier is worse than leaving the blank: the agent will take it as good.
If you couldn't verify something, write it down as pending and say so. And
keep the core under 8 KB.

Ask the user only what you can't verify yourself: which services they bring
up, which ones must not be touched, and whether something breaks easily.

## Step 5: the probe, if it's worth it

If the project has several pieces, write a short script that answers **the
whole** environment at once and note it in the "Probe" section:

- Tell **down** apart from **up but compiling**. With `curl`, exit code 7
  means nobody's there and 28 means someone's there but busy.
- Don't take the machine for granted: no absolute paths, no values pulled
  from unversioned files. Let the root come out of the script itself.
- `ss` and `lsof` don't exist everywhere; `curl` does.

**If the bugs chain already has a probe, reuse it.**

## Step 6: tell the user how it's used

Short, and with what falls to them:

- A feature comes in by telling Claude, or with `/forja:forja-run`: that
  skill is the coordinator, and it says how many agents run and in what
  order.
- **The architect doesn't always come in** — only when the feature introduces
  a new concept — and that decision gets written down with its reason.
- Decisions that are theirs get asked **before** building. A feature with
  one open is `blocked`, and nobody builds on a guess.
- Building happens **by slices**, each reviewed before the next. The chain
  can stop between steps: state lives on disk.
- The builder doesn't commit. **The reviewer commits each slice it accepts,
  on the work branch** — never on the main branch, never a push. Work on a
  feature branch or worktree; merging and pushing are theirs.
- They mount the environment, because the agents don't.
- And what was left half-done in `ENVIRONMENT.md`, if anything.

## What you do NOT do

- **You don't modify `docs/bugs/`.** If the bugs chain runs in this project,
  it has to keep running exactly the same after you've been through here.
- **You don't create features or build them.** This only prepares the ground.
- **You don't invent the content of `ENVIRONMENT.md`.** A wrong map is worse
  than none.
- **You don't adjust `PROTOCOL.md` for this project.** A different rule goes
  in `ENVIRONMENT.md`.
- Don't install dependencies or bring up services to find things out.
