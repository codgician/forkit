# codgician/litellm

Everything the owner does with models goes through their gateway, `dendro.codgician.me`, and so does your own work. It is `ghcr.io/codgician/litellm:my` on an arm64 host with [this configuration](https://github.com/codgician/serenitea-pot/tree/main/modules/nixos/services/litellm). A broken release also takes away the models that could repair it, so a few days behind upstream are better than a gateway that fails.

`checks/litellm` tests each section through the command line, configuration and HTTP only. Every request in it has to bring back the whole answer, streamed or not.

## litellm-copilot-reasoning-effort

The owner picks in their client how hard a model should think, and that takes effect for the models that they get through GitHub Copilot, whoever makes them. Upstream drops the choice for every Copilot chat model that is not from OpenAI, without an error, so the owner gets less thinking than they asked for and does not notice.

The choice arrives as `reasoning_effort`, or as `thinking` for Claude. [Their Copilot models](https://github.com/codgician/serenitea-pot/blob/main/modules/generic/models/providers/github/models.json) change often. On 2026-12-30 the only chat model among them was Gemini. Clients also send the choice to models that cannot use it. Those still have to answer, so there it is left out.

- Upstream: offered in https://github.com/BerriAI/litellm/pull/56284

## litellm-deployment-model

The owner calls a model by one name, and the gateway takes the first provider that has it, subscriptions before paid APIs. Providers spell the same model differently, such as `claude-opus-5-5` and `claude-opus-5.5`, so `model_alias_map` maps every spelling to one public name. The provider still has to be asked for the model in its own spelling, on every route, because each client uses another one: Codex `/v1/responses`, Claude Code `/v1/messages`, others chat completions.

In upstream, `/v1/responses` asks the provider for the public name instead. The provider answers 404, and the gateway stops using it for a while.

- Upstream: offered in https://github.com/BerriAI/litellm/pull/56648

## litellm-owner-hooks

The owner pays for subscriptions to Claude and to Google's AI, and the gateway uses them before APIs that charge for each token. Three files that serenitea-pot mounts into the container do that: `claude_oauth_hook.py`, `google_ai_plan_provider.py` and `antigravity_provider.py`. They import LiteLLM modules by path, so a release in which these have moved takes the subscriptions away.

This needs no patch today. When upstream moves what they import, one bridges the gap until the hooks are adapted in serenitea-pot.

- Upstream: not offered, the hooks are the owner's.
