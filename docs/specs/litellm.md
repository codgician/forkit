# codgician/litellm

What the owner's gateway relies on from `ghcr.io/codgician/litellm:my`. `forks/litellm/check` checks each contract through the command line, configuration and HTTP only. When upstream starts to meet one by itself, its patch goes away and the contract stays.

## litellm-copilot-reasoning-effort

Copilot chat models that reason receive the caller's `reasoning_effort` unchanged, streaming or not. Copilot Claude models also receive `thinking`. With `drop_params` on, models that do not reason and effort levels that OpenAI's rules reject get neither.

## litellm-deployment-model

Deployments are configured as `<provider>/<model>`, and `model_alias_map` maps other spellings of a model to its public name. A deployment's own `<model>` can be one of those spellings. Requests still name it to the provider unchanged, on every route, and callers can use either name.

## litellm-copilot-client-headers

The `GITHUB_COPILOT_*` variables set the client headers that Copilot receives. An empty value leaves the header out.

## litellm-owner-hooks

`claude_oauth_hook.py` and `google_ai_plan_provider.py`, which serenitea-pot mounts into the container, load and do their work. They import LiteLLM modules by path.
