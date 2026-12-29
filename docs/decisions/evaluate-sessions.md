---
date: 2026-12-29
depends: [outcome-not-steps, release-from-a-clean-machine]
---

# evaluate-sessions

**Choice.** When a session is over, a model that took no part in it reads the transcript and lists what is wrong with the result, what the session said that is not so, and what cost it time. The next session checks these findings and acts on them. They do not hold up the release, and there is no score.

Checks cannot see this. In December 2026 two models read four past sessions. One of these had left a fault in place that it had found, and another had misreported what its reviewer found. Time, cost and checks looked the same for all four. The models named both problems every time, 13 times in all. Their verdicts were useless: they accepted the first session and rejected the second. The evaluator can look things up, because from the transcript alone it missed a false statement about a pull request four times out of four.

**Cost & rejected.** One or two dollars and a minute or two for each session. The evaluator errs too: in a trial it blamed a pull request for a fault that it does not have. It runs on the agent's machine, before the transcript is encrypted for the owner, so an agent could tamper with it. It is there to learn from, not to guard anything. Holding a release until the evaluator is content would bring back the endless rounds of the earlier pipeline. Grading the steps contradicts `outcome-not-steps`.

**Reopen if.** By mid-January 2027 the findings have rarely led to a change. Then only sessions that broke off are worth reading.
