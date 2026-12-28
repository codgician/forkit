# codgician/litellm

`ghcr.io/codgician/litellm:my` is the owner's LLM gateway, `dendro.codgician.me`. It runs on an arm64 host with [this configuration](https://github.com/codgician/serenitea-pot/tree/main/modules/nixos/services/litellm). Everything they do with models goes through it, and so does your own work: a broken release also takes away the models that could repair it. A few days behind upstream are fine.

`checks/litellm` checks each need through the command line, configuration and HTTP only. When upstream starts to meet one by itself, its patch goes away and the need stays.

## litellm-copilot-reasoning-effort

Copilot chat models that reason receive the caller's `reasoning_effort` unchanged, streaming or not. Copilot Claude models also receive `thinking`. With `drop_params` on, models that do not reason and effort levels that OpenAI's rules reject get neither.

## litellm-deployment-model

Deployments are configured as `<provider>/<model>`, and `model_alias_map` maps other spellings of a model to its public name. A deployment's own `<model>` can be one of those spellings. Requests still name it to the provider unchanged, on every route, and callers can use either name.

## litellm-copilot-client-headers

The `GITHUB_COPILOT_*` variables set the client headers that Copilot receives. An empty value leaves the header out.

## litellm-owner-hooks

`claude_oauth_hook.py` and `google_ai_plan_provider.py`, which serenitea-pot mounts into the container, load and do their work. They import LiteLLM modules by path.
