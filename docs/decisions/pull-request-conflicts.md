---
date: 2026-12-29
facts: [litellm-contributor-license]
depends: [my-branch, publish-from-a-clean-machine]
---

# pull-request-conflicts

**Choice.** When one of the owner's pull requests conflicts with upstream, the agent resolves that in the owner's name: a pull request that conflicts cannot be merged, and a merged one is a patch less to carry. It merges upstream into the branch of the pull request. Everything else about a pull request is up to the owner.

The merge is a commit of the owner and not of the bot, because upstream may check who has signed its license agreement.

**Cost & rejected.** The owner sees the merge only when it is public. Rebasing instead would rewrite what reviewers have already read, so a branch of a pull request only ever moves forward.
