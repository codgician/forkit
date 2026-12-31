# GitHub

## github-notifications

GitHub notifies the owner of a new issue, a comment and a failed run of a workflow, but not when the text or the title of an issue changes. A run in which only jobs with `continue-on-error` have failed counts as successful, so it is silent too. Other jobs see the result of such a job as `success`.

- Context: 2026-12-31; this repository, with the owner's notification settings
- Evidence: the notification of #22 stayed read when run 52917378538 changed the text; a trial run in which both jobs failed that way ended as `success` and made no notification
- Probe: `gh api 'repos/codgician/forkit/notifications?all=true' --jq '.[] | [.updated_at, .unread, .subject.title]'` with a token of the owner
