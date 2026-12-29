# codgician/litellm

The owner's LLM gateway, `dendro.codgician.me`, is `ghcr.io/codgician/litellm:my` on an arm64 host with [this configuration](https://github.com/codgician/serenitea-pot/tree/main/modules/nixos/services/litellm). Everything they do with models goes through it, and so does your own work: a broken release also takes away the models that could repair it. A few days behind upstream are fine.

`checks/litellm` checks each section through the command line, configuration and HTTP only. Every request in it has to bring back the whole answer, streamed or not.

## litellm-copilot-reasoning-effort

Copilot chat models that reason receive the caller's `reasoning_effort` unchanged, streaming or not. Copilot Claude models also receive `thinking`. With `drop_params` on, models that do not reason and effort levels that OpenAI's rules reject get neither.

Upstream drops both for every Copilot model that is not from OpenAI, so the effort that a caller chooses has no effect.

- Upstream: offered in https://github.com/BerriAI/litellm/pull/56284

## litellm-deployment-model

Deployments are configured as `<provider>/<model>`, and `model_alias_map` maps other spellings of a model to its public name. A deployment's own `<model>` can be one of those spellings. Requests still name it to the provider unchanged, on every route, and callers can use either name.

In upstream, `/v1/responses` sends the public name to the provider instead, which answers 404.

- Upstream: offered in https://github.com/BerriAI/litellm/pull/56648

## litellm-owner-hooks

`claude_oauth_hook.py` and `google_ai_plan_provider.py`, which serenitea-pot mounts into the container, load and do their work. They import LiteLLM modules by path.

This needs no patch today. When upstream moves what they import, one bridges the gap until the hooks are adapted in serenitea-pot.

- Upstream: not offered, the hooks are the owner's.
