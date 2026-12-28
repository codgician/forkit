# forkit

Keeps the owner's software forks current, with nobody looking after them.

forkit does not know how a fork is maintained. For each one it holds what the owner needs from it, a check that proves it, and what forkit may write to. An agent works out the rest, every time anew. A better model therefore does a better job without a change to this repository.

## A run

The workflow starts every day and looks at each fork on its own. If the release already contains the upstream tip and passes its check, that is all. Otherwise:

1. **The maintainer** gets a shell in a container, a clone, the needs and [POLICY.md](POLICY.md), and leaves the next release on a branch. A small merge and a rewrite after a large restructuring are the same task.
2. **The gate** decides whether that branch may go out:
   - It builds on the upstream tip and leaves CI workflows alone.
   - **The reviewer**, a model from another vendor, fails to prove it wrong. It has a machine of its own and can run whatever it likes.
   - The fork's check finds every need met in what is going to be published. For a fork with an image that is the image, as it was built.
3. If the gate refuses, its reasons go back to the maintainer, until it agrees or the budget is spent.
4. What it accepts is published, the image first and then the branch.

If nothing is accepted, the last release stays and the next day tries again. The workflow only fails, which is when GitHub writes to the owner, if a fork has been behind upstream for `patience_days`, if a need or check that the owner changed cannot be met, or if something is broken.

The agents never see a credential: their containers have none, the gateway is called from outside, and tokens that can write are created after the agents are gone.

## Files

| Path | |
| --- | --- |
| `docs/specs/<fork>.md` | The needs. Each `## <id>` is one. |
| `forks/<fork>/check` | Tests the tree in the current directory, or the image that it runs in, and prints `{"need": "<id>", "ok": true}` for each need. One that it does not report on counts as not met. |
| `forks/<fork>/Dockerfile` | The machine that agents and checks work on. `COPY --from=upstream` takes files from the upstream tip. |
| `forks/<fork>/fork.toml` | Where upstream is, and the only branches and image that forkit writes to. |
| `forkit.toml` | Models, budget and patience. |
| `POLICY.md` | What the agents go by. |
| `src/` | The run described above. |

## Changing something

- **What a fork does:** change its spec and its check, and push. No patches are kept here: the maintainer writes them, and they live in the fork's release branch.
- **The models:** name others in `forkit.toml`. The gateway knows their prices and limits.
- **A new fork:** add its spec and directory. Without a spec and a `release` branch it is a plain mirror, like `proxmox-nixos`.

To go back to an earlier image, point the deployed tag at it. This lasts until the next release, so disable the workflow too if that would be too soon.

```bash
docker buildx imagetools create --tag ghcr.io/codgician/litellm:my ghcr.io/codgician/litellm:my-<commit>
gh workflow disable manage.yml
```

## Running it here

This prepares a release in `work/<fork>` and publishes nothing. `forks/litellm` needs an arm64 machine, since that is all its image is built for.

```bash
direnv allow
bun install
export GATEWAY_API_KEY=...
bun src/main.ts maintain nixvirt
```

`bun run test` runs the same commands on small repositories with scripted models. Both need Docker or Podman.
