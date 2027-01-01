---
date: 2026-12-30
depends: [my-branch, publish-from-a-clean-machine]
supersedes: [pull-request-conflicts]
---

# pull-request-upkeep

**Choice.** The agent keeps the owner's open pull requests in a state that upstream can merge, in the owner's name and without asking: a merged one is a patch less to carry. It resolves conflicts by merging upstream into the branch, and it adds fixes. The owner's condition for a fix is that it directly serves what the pull request is for, and is as clean and minimal as possible. A neighbouring bug stays out. What is said in upstream, such as answers and the description of a pull request, is up to the owner.

An offered patch does the same on `my` as in its pull request, so what one gets, the other gets too.

The commits are by the owner and not by the bot, because upstream may check who has signed its license agreement. LiteLLM's check `license/cla` passes only when everyone who committed has.

**Cost & rejected.** The owner sees a commit only when it is public. A fix can also oblige them to renew the description and the proof: LiteLLM wants the same requests against the real provider before and after the change, at the newest commit that changes product code. So it has to be worth that: something that would keep upstream from merging. Rebasing would rewrite what reviewers have already read, so a branch of a pull request only ever moves forward.
