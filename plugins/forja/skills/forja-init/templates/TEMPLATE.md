---
id: FEAT-000
title: <one line, in user language, not code language>
status: requested
architect: yes | no    # with its reason in section 1
area: <area>           # one of the areas ENVIRONMENT.md lists
requested: YYYY-MM-DD
updated: YYYY-MM-DD
---

# FEAT-000 — <title>

<!-- This file: section 1, section 2 and the slice table, ~15 KB in all.
     What the builder and the reviewer write goes in FEAT-000/slice-N.md,
     and long outputs in FEAT-000/evidence/. -->

## 1. The request — feature-analyst

**Summary for whoever's next:** (2 lines: what's being built and what the
first slice is.)

**What problem it solves:** (the problem, not the solution)
**Who it's for:** (who will use it and when)
**User's words:** (verbatim; don't reinterpret)

**Out of scope:** (what someone could assume is included and is NOT)

**Acceptance criteria:** (checkable by someone who didn't build this.
Numbered, never rewritten. "All / none / any" comes with its list of
surfaces, or with the command that lists them.)
- C1 — …

**Architect? yes/no** because …
(if `no`: which existing thing it hangs off, with its path)

**Decisions that aren't mine:** (each with its options and consequences, or
"resolved: <what the user said>". With one open, the feature is `blocked`.)

## 2. The plan — feature-architect

*(empty until the architect runs; at most 8 KB)*

## Slices

| # | What it does | State | Round | Commit |
|---|---|---|---|---|
| 1 | … | pending | 0 | — |

<!-- Commit: `yes` once the reviewer committed the slice; the hash is in its
     report and in `git log --grep 'FEAT-000 s1'`. -->
