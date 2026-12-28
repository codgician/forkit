---
date: 2026-12-29
facts: [litellm-contributor-license]
depends: [my-branch, release-from-a-clean-machine]
---

# pull-request-conflicts

**Choice.** When one of the owner's pull requests conflicts with upstream, this repository resolves that in the owner's name: a pull request that conflicts cannot be merged, and a merged one is a patch less to carry. It merges upstream into the pull request and takes the files of the patch from `my`, where they have passed the checks. It does nothing when there is no conflict, or when the pull request has something that `my` does not. Everything else about a pull request is up to the owner.

The merge is a commit of the owner and not of the bot, because upstream may check who has signed its license agreement.

**Cost & rejected.** A patch that is offered has to stay the same on `my` as in the pull request, except for workflows, which `my` cannot change. Rebasing the pull request instead would rewrite what reviewers have already read.
