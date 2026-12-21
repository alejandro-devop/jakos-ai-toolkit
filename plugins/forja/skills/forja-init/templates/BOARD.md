# Feature board

One row per feature. It's the index, not the content: what's known about a
feature lives in its dossier (`FEAT-NNN-*.md`), never in a cell here.

**A row is at most 200 characters.** Agents don't read this file whole: they
find their row with `grep -n 'FEAT-NNN'` and edit that line only. The user
decides the order, not an agent.

| ID | State | Slice | Area | Title |
|---|---|---|---|---|
| — | — | — | — | _No features in progress._ |

**Slice** says which one it's on: `2/4` is "the second of four", so a feature
in `building` at `3/4` has two accepted and one in progress.

Delivered and discarded rows can be moved to `BOARD-archive.md` whenever this
file gets long; nothing reads the archive by default.
