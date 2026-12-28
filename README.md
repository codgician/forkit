# forkit

Agents look after the software that I depend on. This repository says what I need. It does not say how to do it.

- [`AGENTS.md`](AGENTS.md) is the job, for any agent and any harness.
- [`docs/specs`](docs/specs) is what I need, one file for each thing. Changing a file here changes what gets released.
- [`docs/principles.md`](docs/principles.md) and [`docs/decisions`](docs/decisions) are what I have decided, kept with [Compass](https://github.com/codgician/compass).
- [`checks`](checks) proves the needs from the outside.
- [`notes`](notes) belongs to the agents. It is what they remember.
- [`duty.yml`](.github/workflows/duty.yml) wakes an agent every day on a machine of its own, and publishes what holds up on a clean one. Its table is all that can be written to.
- [`harness`](harness) picks the models.

To ask for something, run the workflow with a sentence, answer in the issue it opened, or start an agent in this directory.

## Going back

Every released image keeps its tag. This needs no model, which matters because the models come through LiteLLM:

```sh
docker buildx imagetools create --tag ghcr.io/codgician/litellm:my ghcr.io/codgician/litellm:my-<commit>
```
