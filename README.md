# forkit

I often change software that others write. Some of my changes go upstream as pull requests, others are too specific for that. Each of these projects has a fork, and I use its branch `my`:

> `my` = what it follows upstream + my patches that are not in there yet

This repository remembers what each patch is for. Every day an agent moves the patches onto the new upstream, resolves conflicts so that each patch still does what it is for, and drops those that upstream has. When one of my pull requests conflicts, it is resolved in the same way.

- [`docs/specs`](docs/specs) has a file for each fork and a section for each patch: what it is for, and whether I offered it upstream.
- The table in [`duty.yml`](.github/workflows/duty.yml) says what each `my` follows: a branch, or the latest release. Nothing else can be written to.
- [`checks`](checks) shows that each patch still does what it is for. A new `my` replaces the old one only when all of them pass on a clean machine.
- [`docs`](docs) also has the goal and the decisions behind this, kept with [Compass](https://github.com/codgician/compass).
- [`AGENTS.md`](AGENTS.md) is the agent's job, [`notes`](notes) is its memory, and [`harness`](harness) picks the models.
- When the agent is done, another model reads what it did and leaves its findings for the next day's agent. [`evaluate.md`](harness/evaluate.md) is what it is asked.

## Changing something

- **Add a patch:** start an agent in this directory and point it to the pull request or branch. It writes the section and the check, and the next run puts the patch on `my`.
- **Drop a patch:** delete its section.
- **Add a fork:** add a row to the table and a file to `docs/specs`.
- **Change a model or the job:** [`exam.md`](harness/exam.md) shows whether it does better.
- **Anything else:** run the workflow with a sentence, or answer in the issue it opened.

## Going back

Every released image keeps its tag. This needs no model, which matters because the models come through LiteLLM:

```sh
docker buildx imagetools create --tag ghcr.io/codgician/litellm:my ghcr.io/codgician/litellm:my-<commit>
```

Then restart `podman-litellm` on lumine, which pulls the image.
