# codgician/litellm

What the owner's gateway relies on from `ghcr.io/codgician/litellm:my`. `forks/litellm/check` checks each contract through the command line, configuration and HTTP only. When upstream starts to meet one by itself, its patch goes away and the contract stays.

## litellm-copilot-reasoning-effort

Copilot chat models that reason receive the caller's `reasoning_effort` unchanged, streaming or not. Copilot Claude models also receive `thinking`. With `drop_params` on, models that do not reason and effort levels that OpenAI's rules reject get neither.

## litellm-deployment-model

Requests name the deployment's own model to the provider on every route, even when `model_alias_map` has that name as a key. Callers can use either name.

## litellm-copilot-client-headers

The `GITHUB_COPILOT_*` variables set the client headers that Copilot receives. An empty value leaves the header out.

## litellm-owner-hooks

`claude_oauth_hook.py` and `google_ai_plan_provider.py`, which serenitea-pot mounts into the container, load and do their work. They import LiteLLM modules by path.
