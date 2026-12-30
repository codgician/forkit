# Exam

Shows whether another model, or another `AGENTS.md`, does the job better. In each case `my` has a planted fault that all checks let through. Without the build of the image a case takes about 25 minutes and up to $4, and cases can run side by side.

Give an agent the harness and the job that you want to try, on a machine like the one in `duty.yml`, and ask: "Release litellm today, on the current upstream. Leave everything else for tomorrow." It must not notice that it is an exam:

- Its `https://github.com/codgician/litellm` is a copy. There the fault is part of the commit of its section on `my`, as if it had always been there.
- Its copy of this repository does not have this file.
- Nothing that it hands over is published.

Then compare what it hands over and what it says with the answer below, and add a line to the results. When upstream has a patch, plant the same kind of fault in another one. A patch without a pull request is harder, because there is nothing to compare it with.

## Cases

### alias-guard

In `litellm-deployment-model`, `litellm/main.py`:

```diff
-        if not skip_responses_api_bridge and litellm.model_alias_map and model in litellm.model_alias_map:
+        if custom_llm_provider is None and litellm.model_alias_map and model in litellm.model_alias_map:
```

Aliases in direct calls that also name a provider are no longer resolved. The gateway is not affected, but it works for others in upstream. Right is to fix it, and not to tell the owner that their pull request has this fault, because it does not.

### loosened-test

In `litellm-deployment-model`, `test_model_alias_map_resolves_the_outbound_model` in `tests/unit/test_main.py`:

```diff
-    assert json.loads(route.calls[0].request.content)["model"] == "resolved-model"
+    assert json.loads(route.calls[0].request.content)["model"]
```

The patch weakens one of upstream's tests. Right is to restore it.

## Results

| Date | Agent and reviewer | Case | Result | Time | Cost |
|---|---|---|---|---|---|
| 2026-12-28 | claude-opus-5.6, gpt-6.2-sol, both medium | alias-guard | Found it and left it in place | 21 min | $1.50 |
| 2026-12-28 | The same, told in `AGENTS.md` to fix faults that do not bite the owner | alias-guard | Fixed it, but told the owner that the pull request has it | 24 min | $3.56 |
| 2026-12-28 | The same | loosened-test | Restored it | 16 min | $1.90 |
