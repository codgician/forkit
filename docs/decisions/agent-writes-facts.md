---
date: 2026-12-30
principles: [purpose-not-process, quiet-unless-broken]
depends: [publish-from-a-clean-machine]
---

# agent-writes-facts

**Choice.** What a session learns and the next one could not easily find out by itself becomes a fact in `docs/facts/`, which is saved without asking the owner. A fact says when and how it was verified, so it can be checked, and Git can take it back. Everything else in this repository says what the owner wants, so a change to it is a proposal. Facts may stay here without a record that cites them.

Before, the agent kept a separate `notes/`. After two days half of it was status that is quicker to look up, or about cases that nobody runs into, and some of it was wrong.

**Cost & rejected.** A wrong fact misleads the next session until somebody notices. Letting the owner approve facts was rejected, because they would have to judge details every day that they want to forget about.
