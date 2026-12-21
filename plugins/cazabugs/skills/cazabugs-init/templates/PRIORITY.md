# Priority scale and dossier template

Only the `bug-reporter` reads this file. The states, the lanes and the rest
of the method are in [PROTOCOL.md](PROTOCOL.md).

## Priority: how blocking it is for whoever's using it

There is exactly one axis: **can the person finish what they came to do?** Not
technical severity, not how ugly it looks.

| | Meaning | Rule of thumb |
|---|---|---|
| **P0** | They can't. And there's no way around. | The product won't load, the main task is impossible, data gets lost or corrupted. Handled now. |
| **P1** | They can't by the normal path, but there's an awkward detour. | A dead button with a twin on another screen; a form that fails and forces redoing everything. |
| **P2** | They can finish, but with friction or confusion. | Something looks wrong, a text misleads, something takes too long without quite breaking. |
| **P3** | Doesn't affect the task. | Visual detail, minor inconsistency, debt only the code's author sees. |

Two corrections to the result:

- **How many people it happens to** breaks ties within the same level, it
  doesn't change level.
- **A data bug moves up one level.** Losing or mis-saving something the person
  wrote weighs more than the annoyance of the moment, because the damage
  stays.

If the report isn't enough to pick between two levels, take the lower of the
two and note in the dossier what it would take to raise it. Inflated priority
is useless priority.

## Dossier template

Sections 2 to 4 start as bare headings: each agent carries the fields of its
own section.

```markdown
---
id: BUG-000
title: <one line, in user language, not code language>
status: reported
priority: P2
size: normal          # trivial | normal | risky
area: <area>          # whatever this project uses; ENVIRONMENT.md lists them
reported: YYYY-MM-DD
updated: YYYY-MM-DD
github_issue: <N>     # only if it came from a GitHub issue
---

# BUG-000 — <title>

## Handoff

- **Fails:** (what and where, one line)
- **Cause:**
- **Scope:**
- **Done when:**
- **Path used:**
- **Changed:**
- **Risks:**
- **Open:** (questions for the user, or what's left for them to confirm)

## 1. Report — bug-reporter

**What happens:**
**Where:** (URL, screen, component if known)
**How to get there:** (numbered steps)
**What should happen:**
**Environment:** (device, platform, version; "not stated" is an answer)
**Who it happens to:** (everyone / one platform only / admin only / …)
**Impact:** (what the person can't do — this is what justifies the priority)
**Priority: PN** because …
**Size:** trivial | normal | risky, because …
**User's words:** (verbatim quote; don't reinterpret it)
**Origin:** (who told it and through what channel; if it was an issue, its URL
and the paths of the screenshots downloaded to `docs/bugs/attachments/`)
**Gaps:** (concrete questions, if any)

## 2. Confirmation & analysis — bug-detective

## 3. Fix — bug-hunter

## 4. Audit — bug-auditor
```
