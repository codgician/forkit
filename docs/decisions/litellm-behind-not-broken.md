---
date: 2026-12-29
specs: [forkit-consumers]
---

# litellm-behind-not-broken

**Choice.** The owner's gateway may be a few days behind upstream, but it must not fail. `speed-over-safety` gives way here, because a broken release of LiteLLM also takes away the models that could repair it.

**Cost & rejected.** New models and fixes from upstream arrive later. Repairing a release after it broke, as with the other forks, would need those models. Going back to an earlier image works without them, but the owner has to do it by hand.
