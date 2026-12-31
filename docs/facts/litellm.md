# LiteLLM

## litellm-contributor-license

Pull requests to LiteLLM have a check, `license/cla`, that passes when all their committers have signed its contributor license agreement.

- Context: 2026-12-29; pull requests to BerriAI/litellm
- Evidence: https://github.com/BerriAI/litellm/pull/56284#issuecomment-7669425335

## litellm-proof-of-fix

LiteLLM wants a pull request to show the same requests against the real provider before and after the change, at the newest commit that changes product code. The description has to follow the commits, and says which test assertions the change deletes or loosens, and why. So a new fix makes the description and its proof outdated. A comment has at most 25 words.

- Context: 2026-12-30; pull requests to BerriAI/litellm
- Evidence: `AGENTS.md` and `.github/PULL_REQUEST_TEMPLATE/general.md` in BerriAI/litellm at 4524e64c55

## litellm-real-anthropic

`https://dendro.codgician.me/anthropic` hands requests on to `https://api.anthropic.com` as they are, so it can prove a fix on the real API: it goes into `ANTHROPIC_API_BASE`, and the gateway's key into `ANTHROPIC_API_KEY`. The other paths of the gateway resolve the names of models first, which hides a wrong one. The owner pays for each token there, so use a small model.

- Context: 2026-12-30; the gateway that sessions use
- Evidence: it answers with `x-litellm-model-api-base: https://api.anthropic.com/v1/messages`, and with Anthropic's own 404 for `claude-haiku-5.5`, which `/v1/messages` accepts
- Probe: `curl -sSi https://dendro.codgician.me/anthropic/v1/models -H "x-api-key: $GATEWAY_API_KEY" -H 'anthropic-version: 2023-06-01'`

## litellm-stream-refusals

When a provider refuses a streamed request with a status that is not worth a retry, such as 403, LiteLLM does not go on to the deployment with the next `order` on `/v1/responses` and `/v1/messages`. This is about custom providers, whose stream fails only when it is read. Chat completions, and all three routes without streaming, do go on, and with 429 or 503 all of them do.

- Context: 2026-12-31; upstream 22f9256f41, and `my` at 31706bd184 and 1078bb35ab
- Evidence: a custom provider that raises `CustomLLMError(403)` in `astreaming`, in front of a working deployment; the owner's gateway did the same when Antigravity answered 403

## litellm-runs-from-source

A LiteLLM source tree runs without building anything, in minutes instead of the 50 that the image takes: `checks/litellm`, the gateway in front of real models, calls from Python, and upstream's unit tests. It takes a container of `python:3.13-slim` with `litellm[proxy]` from PyPI, in the version closest to the tree, and the tree on `PYTHONPATH`. The Rust part is then the one of that version. A tree that imports something newer from it does not start (`ImportError` from `litellm_runtime._rust`): a `sitecustomize.py` on `PYTHONPATH` can add a stand-in for the missing function. At 22f9256f41 the tree also refuses a Rust part without `__version__`, which 1.117.0rc1 lacks, so the same file sets it on `litellm_runtime._rust` to the version from PyPI. For trees before 1.117 its `litellm/rust_bridge/_rust.abi3.so` has to be copied into the tree. The unit tests also need `prisma`, `Pillow`, and the test packages in the versions that `pyproject.toml` pins, and upstream's `dev_config.yaml` needs `a2a-sdk`.

About one in a hundred unit tests fails there on plain upstream too, for lack of optional packages or because tests influence each other. So compare with a run without the change, and run what differs by itself.

Where only an image will do, one to test in takes 14 minutes with `--build-arg MATURIN_PEP517_ARGS="--profile ci"`, as in upstream's `image-scan.yml`.

- Context: 2026-12-30; upstream 4524e64c55 on x86-64 and f7fb99f450 on arm64, `litellm[proxy]==1.117.0rc1`
- Evidence: f7fb99f450 and 22f9256f41 needed a stand-in for `billable_route_management_call_prefix`, and 22f9256f41 also the version; on 4524e64c55, 43798 unit tests passed and 512 failed on plain upstream, in the 244 files that touch the Responses API; `checks/litellm` met `litellm-deployment-model` and `litellm-owner-hooks` on upstream with the fix of #56648
- Probe: `docker run --rm -v <tree>:/src:ro -v ./checks/litellm:/forkit:ro -e PYTHONPATH=/src --entrypoint /forkit/check <container>`
