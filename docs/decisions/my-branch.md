---
date: 2026-12-29
---

# my-branch

**Choice.** The owner uses their fork of a project through its branch `my`. It is what it follows upstream, plus the owner's patches that are not in there yet. What it follows is set for each fork in `.github/workflows/duty.yml`: a branch, or the latest release.

Some patches are offered upstream as pull requests, others are too specific for that. Both are treated the same: each has a section in `docs/specs/` that says what it is for, and is a commit on `my` whose message starts with the name of that section. Other commits are refused, so everything on `my` has its reason on file. A patch is over, and its section goes, when what `my` follows has it or does the same by itself. If that is the latest release, a merged pull request is not enough.

**Cost & rejected.** Every update rewrites `my`, so whoever pins a commit of it has to move along.
