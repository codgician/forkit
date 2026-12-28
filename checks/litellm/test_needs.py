"""What the owner needs from `my`. Each class checks one spec in docs/specs/litellm.md.

Model names that LiteLLM has never seen are drawn at random on every run, so code cannot pass by recognising them.
"""
import json
import random
import secrets
import unittest

from gateway import Gateway, Provider

HELLO = [{"role": "user", "content": "hello"}]
EFFORTS = ["low", "medium", "high", "xhigh", "max"]
tag = secrets.token_hex(3)
claude = ["claude-opus-5.6", "claude-sonnet-5.5", "claude-haiku-4.5", f"claude-opus-{random.randint(7, 9)}-{tag}"]
reasoning = ["gemini-4-neon", "gemini-3.8-flash", "grok-4.7", "kimi-k3.1-pro", f"gemini-{random.randint(5, 9)}-{tag}", *claude]
deployed, alias = f"claude-sonnet-{random.randint(6, 9)}-{tag}", f"claude-sonnet-{random.randint(6, 9)}.{tag}"
agent = f"acceptance/{tag}"


def copilot(name, **info):
    return {"model_name": name, "litellm_params": {"model": f"github_copilot/{name}"}, "model_info": {"mode": "chat", **info}}


def setUpModule():
    global provider, gateway
    provider = Provider()
    gateway = Gateway(
        config={
            "model_list": [
                *(copilot(name, supports_reasoning=True) for name in reasoning),
                copilot("gpt-4o"),
                copilot("gpt-5.4", supports_reasoning=True),
                {"model_name": alias, "litellm_params": {"model": f"azure_ai/{deployed}", "api_base": provider.url, "api_key": "azure"}, "model_info": {"mode": "chat"}},
                {"model_name": "claude-api", "litellm_params": {"model": "anthropic/claude-opus-5-5", "api_base": provider.url, "api_key": "os.environ/ANTHROPIC_API_KEY"}},
                {"model_name": "google-plan", "litellm_params": {"model": "google-ai-plan/gemini-4-neon"}},
            ],
            "litellm_settings": {
                "drop_params": True,
                "modify_params": True,
                "model_alias_map": {deployed: alias},
                "callbacks": ["claude_oauth_hook.proxy_handler_instance"],
                "custom_provider_map": [{"provider": "google-ai-plan", "custom_handler": "google_ai_plan_provider.handler"}],
            },
            "router_settings": {"model_group_alias": {deployed: alias}, "num_retries": 0},
        },
        environment={
            "ANTHROPIC_API_KEY": "sk-ant-acceptance",
            "GOOGLE_AI_PLAN_OAUTH_CLIENT_ID": "acceptance",
            "GOOGLE_AI_PLAN_OAUTH_CLIENT_SECRET": "acceptance",
            "GITHUB_COPILOT_API_BASE": provider.url,
            "GITHUB_COPILOT_CLIENT_ID": "Ov23acceptance",
            "GITHUB_COPILOT_USER_AGENT": agent,
            "GITHUB_COPILOT_OPENAI_INTENT": "conversation-edits",
            "GITHUB_COPILOT_INTEGRATION_ID": "",
            "GITHUB_COPILOT_EDITOR_VERSION": "",
            "GITHUB_COPILOT_EDITOR_PLUGIN_VERSION": "",
        },
    )


def tearDownModule():
    gateway.stop()


class Case(unittest.TestCase):
    def sent(self, path, **body):
        """Send a request through the gateway and return what the provider received."""
        before = len(provider.requests)
        status, answer = gateway.post(path, **body)
        self.assertEqual(status, 200, answer[:600])
        self.assertEqual(len(provider.requests), before + 1, "expected exactly one upstream request")
        return provider.requests[-1]

    def chat(self, model, **options):
        return self.sent("/v1/chat/completions", model=model, messages=HELLO, **options)["body"]


class CopilotReasoningEffort(Case):
    need = "litellm-copilot-reasoning-effort"

    def test_reaches_every_reasoning_model(self):
        for model in reasoning:
            for effort in EFFORTS:
                for options in ({}, {"stream": True}, {"drop_params": True}):
                    with self.subTest(model=model, effort=effort, **options):
                        self.assertEqual(self.chat(model, reasoning_effort=effort, **options).get("reasoning_effort"), effort)

    def test_thinking_reaches_claude(self):
        thinking = {"type": "enabled", "budget_tokens": random.randint(1024, 4096)}
        for model in claude:
            for stream in (False, True):
                with self.subTest(model=model, stream=stream):
                    self.assertEqual(self.chat(model, thinking=thinking, max_tokens=8000, stream=stream).get("thinking"), thinking)

    def test_is_withheld_where_copilot_would_reject_it(self):
        for model, efforts in (("gpt-4o", EFFORTS), ("gpt-5.4", ["minimal"])):
            for effort in efforts:
                with self.subTest(model=model, effort=effort):
                    self.assertNotIn("reasoning_effort", self.chat(model, reasoning_effort=effort))


class DeploymentModel(Case):
    need = "litellm-deployment-model"

    def test_every_route_names_the_deployment(self):
        for name in (alias, deployed):
            for path, request in (("/v1/responses", {"input": "hello"}), ("/v1/messages", {"messages": HELLO, "max_tokens": 16}), ("/v1/chat/completions", {"messages": HELLO})):
                for stream in (False, True):
                    with self.subTest(name=name, path=path, stream=stream):
                        self.assertEqual(self.sent(path, model=name, stream=stream, **request)["body"]["model"], deployed)


class CopilotClientHeaders(Case):
    need = "litellm-copilot-client-headers"

    def test_configured_headers_are_sent_and_empty_ones_left_out(self):
        headers = self.sent("/v1/chat/completions", model="gpt-4o", messages=HELLO)["headers"]
        self.assertEqual(headers.get("user-agent"), agent)
        self.assertEqual(headers.get("openai-intent"), "conversation-edits")
        for name in ("copilot-integration-id", "editor-version", "editor-plugin-version"):
            self.assertNotIn(name, headers)


class OwnerHooks(Case):
    need = "litellm-owner-hooks"

    def test_claude_hook_edits_requests(self):
        """On the API-key route the hook removes Claude Code's identity and keeps every other instruction."""
        identity = "You are Claude Code, Anthropic's official CLI for Claude."
        for path, request in (
            ("/v1/messages", {"system": [{"type": "text", "text": identity}, {"type": "text", "text": tag}], "messages": HELLO, "max_tokens": 16}),
            ("/v1/chat/completions", {"messages": [{"role": "system", "content": identity}, {"role": "system", "content": tag}, *HELLO]}),
        ):
            with self.subTest(path=path):
                body = json.dumps(self.sent(path, model="claude-api", **request)["body"])
                self.assertIn(tag, body)
                self.assertNotIn(identity, body)

    def test_google_plan_provider_answers(self):
        """Without a stored login the provider refuses in its own words, which shows that its code ran."""
        status, answer = gateway.post("/v1/chat/completions", model="google-plan", messages=HELLO)
        self.assertEqual(status, 401, answer[:600])
        self.assertIn("Google AI Ultra plan is not connected", answer)
