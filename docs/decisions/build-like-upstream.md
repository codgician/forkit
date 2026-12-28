---
date: 2026-12-28
depends: [my-branch]
---

# build-like-upstream

**Choice.** Releases are built the way upstream builds them, with upstream's Dockerfile and compiler settings. To save time, change only what this repository controls.

**Cost & rejected.** A LiteLLM image takes about 50 minutes, mostly for the Rust extension. Compiler settings of our own would shorten that, but we would run a build that nobody upstream does.
