# Bugs that come from a GitHub issue

Read this only when the dossier's front-matter has `github_issue:`. If the
field isn't there, the bug didn't come from GitHub and there's nobody to
answer.

The repo's issues with the `bug` label enter the queue via `/bugs-github`,
which hands them out to the `bug-reporter`. The `github_issue:` field is the
only link that survives across sessions, and it's what keeps an issue from
being registered twice.

## The trip back, in two beats

1. **The `bug-auditor` comments** on the issue, and only if its verdict is
   `closed`. A returned bug gets no comment: there's nothing to tell the
   reporter yet.
2. **`issues-close.sh` closes** (it ships with the `bugs-github` skill), once
   the fix is pushed. Dry-run by default; `--close` does it for real.

Keeping them apart is deliberate. When the auditor finishes, the fix lives on
one machine, and announcing "resolved" in public with the code unpublished is
lying without meaning to. So the script decides from the dossier **as it is
on `origin/main`**: if it says `status: closed` there, the commit that left
it that way is published, and since the fix and the dossier travel together,
so is the code. A dossier closed only locally is listed as "waiting for push"
and left alone.

## The auditor's comment

Check first that it isn't there already — you may be auditing for the second
time, after a `returned`:

```bash
gh issue view <N> --json comments --jq '.comments[].body' | grep -c 'bug-auditor: BUG-NNN'
```

Non-zero: it's already said, don't repeat it. Zero: pipe the body in through
`--body-file -`, one quoted argument per line; with inline `--body` the
quotes and the markdown line breaks fall apart:

```bash
printf '%s\n' "<line 1>" "" "<line 2>" | gh issue comment <N> --body-file -
```

The body is your summary for the user, with two adjustments, because there
it's read by whoever reported, not whoever maintains:

- **No file paths and no `file:line`.** The reporter doesn't have the repo in
  front of them.
- **What went unchecked goes in explicitly**, with the concrete question it
  would take to close it for good. If a part of the issue didn't reproduce,
  that's the first thing to say, not a footnote: it's where that person can
  contribute something you can't get on your own.

End the comment with the marker `<!-- bug-auditor: BUG-NNN -->` on its own
line. It's invisible when reading and it's what keeps a second audit from
commenting twice.

Pending confirmations **don't prevent commenting, or closing later**: closed
means "tested in everything that can be tested here, and the rest is said".
If the reporter replies with something that knocks it down, the issue gets
reopened — which is cheap, and is the reason this can be automatic.

If `gh` isn't there or isn't authenticated, that's no reason to stop: say so
in one line of your summary and move on. The audit stands either way.

Close your summary for the user with:

> I commented on issue #N. It stays open on purpose and closes when you push,
> with `issues-close.sh --close`.

**You comment, you don't close.** You don't change the issue's labels and you
don't open another.
