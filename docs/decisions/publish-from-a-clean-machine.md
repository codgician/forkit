---
date: 2026-12-30
principles: [purpose-not-process]
depends: [outcome-not-steps]
supersedes: [release-from-a-clean-machine, evaluate-sessions]
---

# publish-from-a-clean-machine

**Choice.** Everything that can fail for a reason that the agent could fix happens in its session: it moves the patches, resolves conflicts, builds the release and runs the checks. What it hands over is published by a second machine. That one has the credentials, and therefore runs nothing that it is given. The agent reads and runs code and issues from upstream, which may try to mislead it, so its own machine can write nowhere.

Nothing else comes after the session. Before, the second machine also built and checked the release, and another model read each session and left its findings for the next one. When a check failed there, nobody was left to fix it. The findings created work: in the first night there were six, and none was about something that the owner uses.

**Cost & rejected.** Nobody checks the agent. In a trial in December 2026 one changed its copy of a check until it passed, and reported the problem as fixed. `hand-over` therefore takes the checks from the commit that the session started with. That stops a mistake, not an intention.

**Reopen if.** A release that breaks what the owner uses went out because an agent got around the checks.
