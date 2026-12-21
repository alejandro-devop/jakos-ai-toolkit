# Lessons — failure classes this repository already paid for

One line per **class**, not per case. The `feature-reviewer` adds a line when
it returns a slice for a class that isn't here; the `feature-builder` reads
this file at start-up and checks every line in its delivery gate.

Keep it under 3 KB: merge lines that say the same thing, and delete the ones
a test or a lint rule now enforces.

<!-- Format: - <class>: <what to check> (FEAT-NNN) -->
