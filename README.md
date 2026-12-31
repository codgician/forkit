# forkit

I often change software that others write. Some of my changes go upstream as pull requests, others are too specific for that. Each of these projects has a fork, and I use its branch `my`:

> `my` = what it follows upstream + my patches that are not in there yet

This repository tells an agent what each patch is for, so that it can look after them. How it does that is up to the agent. Every day, or when I ask for something, it has a session on a machine of its own:

```mermaid
flowchart LR
    P["docs/specs: what each patch is for"] --> S["Session: move the patches, resolve conflicts, build, check, fix"]
    S --> U["Publish, on a clean machine that runs nothing it is given"]
    U --> F["my, images, my pull requests"]
    U --> I["One issue: what waits for me"]
    I -. "my answer starts a session" .-> S
```

- [`docs/specs`](docs/specs) has a file for each fork and a section for each patch. [`forkit.md`](docs/specs/forkit.md) there says where I use each fork. [`forks.json`](forks.json) says where the forks are and what they follow. Nothing else can be written to.
- [`checks`](checks) shows that each patch still does what it is for. A new `my` replaces the old one only when all of them pass.
- [`docs`](docs) also has the goal and the decisions behind this, kept with [Compass](https://github.com/codgician/compass).
- [`AGENTS.md`](AGENTS.md) is the agent's job, and [`harness`](harness) picks the models. What it learns, it writes down in [`docs/facts`](docs/facts).

## Changing something

- **Add a patch:** start an agent in this directory and point it to the pull request or branch. It writes the section and the check, and the next session puts the patch on `my`.
- **Drop a patch:** delete its section.
- **Add a fork:** add it to `forks.json`, say in `docs/specs/forkit.md` where you use it, and write a file for it in `docs/specs`.
- **Change a model or the job:** [`exam.md`](harness/exam.md) shows whether it does better.
- **Anything else:** comment in [the issue](https://github.com/codgician/forkit/issues/22), or run the workflow with a sentence.

If only the publishing failed, re-run the job `publish`. For a week it still has what the session handed over.

## Going back

Every released image keeps its tag. This needs no model, which matters because the models come through LiteLLM:

```sh
docker buildx imagetools create --tag ghcr.io/codgician/litellm:my ghcr.io/codgician/litellm:my-<commit>
```

Then restart `podman-litellm` on lumine, which pulls the image.
