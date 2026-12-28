---
date: 2026-12-28
depends: [outcome-not-steps]
---

# release-from-a-clean-machine

**Choice.** The agent may do anything on its own machine, which can write nowhere. A second machine, on which no agent has been, builds what the agent hands over, runs the checks of this repository on it and publishes it. What an agent says about its own work is not enough: in a trial in December 2026 one changed its copy of a check until it passed, and reported the problem as fixed. Code and issues from upstream, which it reads and runs, may also try to mislead it.

**Cost & rejected.** Every release is built from scratch, which takes about 50 minutes for LiteLLM. Publishing from the agent's machine would save that, but then nothing would stand between a mistake there and what the owner uses.
