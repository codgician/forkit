"""Runs the gateway as production does, in front of a fake provider that records what it receives.

Nothing here imports LiteLLM. Only the command line, config file, environment and HTTP are used,
so upstream can restructure its code without breaking these checks. Standard library only, so it
also runs inside the production image.
"""
import json
import os
import pathlib
import socket
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

KEY = "sk-acceptance"
# Taken from where they are deployed, so that these checks never pass on a stale copy.
HOOKS_URL = "https://raw.githubusercontent.com/codgician/serenitea-pot/main/modules/nixos/services/litellm/hooks/"


def fetch_hooks(directory):
    for name in ("claude_oauth_hook.py", "google_ai_plan_provider.py"):
        with urllib.request.urlopen(HOOKS_URL + name, timeout=30) as response:
            (directory / name).write_bytes(response.read())


class Provider:
    """Answers like Copilot, Azure and Anthropic, and remembers every request."""

    def __init__(self):
        self.requests = []
        provider = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_): pass

            def do_GET(self): self.reply(404, {"error": "not found"})

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers.get("content-length", 0))) or b"{}")
                provider.requests.append({"path": self.path, "headers": {k.lower(): v for k, v in self.headers.items()}, "body": body})
                model, stream = body.get("model"), body.get("stream")
                if "/messages" in self.path:
                    return self.reply(200, {"id": "msg_1", "type": "message", "role": "assistant", "model": model, "content": [{"type": "text", "text": "ok"}],
                                            "stop_reason": "end_turn", "stop_sequence": None, "usage": {"input_tokens": 1, "output_tokens": 1}})
                if "/responses" in self.path:
                    return self.reply(200, {"id": "resp_1", "object": "response", "created_at": 1, "model": model, "status": "completed", "parallel_tool_calls": True, "tool_choice": "auto", "tools": [],
                                            "output": [{"type": "message", "id": "m1", "role": "assistant", "status": "completed", "content": [{"type": "output_text", "text": "ok", "annotations": []}]}],
                                            "usage": {"input_tokens": 1, "output_tokens": 1, "total_tokens": 2}})
                base = {"id": "c1", "created": 1, "model": model}
                if stream:
                    chunks = [{**base, "object": "chat.completion.chunk", "choices": [{"index": 0, "delta": {"role": "assistant", "content": "ok"}, "finish_reason": None}]},
                              {**base, "object": "chat.completion.chunk", "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]}]
                    data = "".join(f"data: {json.dumps(c)}\n\n" for c in chunks) + "data: [DONE]\n\n"
                    return self.reply(200, data.encode(), "text/event-stream")
                self.reply(200, {**base, "object": "chat.completion", "choices": [{"index": 0, "message": {"role": "assistant", "content": "ok"}, "finish_reason": "stop"}],
                                 "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}})

            def reply(self, status, body, kind="application/json"):
                data = body if isinstance(body, bytes) else json.dumps(body).encode()
                self.send_response(status)
                self.send_header("content-type", kind)
                self.send_header("content-length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()


class Gateway:
    def __init__(self, config, environment):
        self.dir = pathlib.Path(tempfile.mkdtemp(prefix="gateway-"))
        (self.dir / "github").mkdir()
        (self.dir / "github/access-token").write_text("gho_acceptance")
        (self.dir / "config.yaml").write_text(json.dumps(config))  # JSON is YAML
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            self.port = probe.getsockname()[1]
        fetch_hooks(self.dir)
        # The gateway must not reach real services: the credentials are fake, and it looks them up for every request.
        env = {**os.environ, "HTTPS_PROXY": "http://127.0.0.1:9", "LITELLM_MASTER_KEY": KEY, "LITELLM_LOCAL_MODEL_COST_MAP": "True", "DO_NOT_TRACK": "True", "HOME": str(self.dir),
               "GITHUB_COPILOT_TOKEN_DIR": str(self.dir / "github"), "GOOGLE_AI_PLAN_TOKEN_DIR": str(self.dir),
               "PYTHONPATH": os.pathsep.join(map(os.path.abspath, [*filter(None, os.environ.get("PYTHONPATH", "").split(os.pathsep)), self.dir])), **environment}
        self.log = self.dir / "log"
        with self.log.open("wb") as log:
            self.process = subprocess.Popen(["litellm", "--config", str(self.dir / "config.yaml"), "--host", "127.0.0.1", "--port", str(self.port)],
                                            env=env, stdout=log, stderr=subprocess.STDOUT, cwd=self.dir)
        for _ in range(600):
            if self.process.poll() is not None:
                break
            try:
                if self.get("/v1/models")[0] == 200:
                    return
            except OSError:
                pass
            time.sleep(0.5)
        raise RuntimeError("the gateway did not start:\n" + self.log.read_text(errors="replace")[-3000:])

    def call(self, method, path, body=None):
        request = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", method=method, data=None if body is None else json.dumps(body).encode(),
                                         headers={"authorization": f"Bearer {KEY}", "content-type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.status, response.read().decode()
        except urllib.error.HTTPError as error:
            return error.code, error.read().decode()

    def get(self, path): return self.call("GET", path)
    def post(self, path, **body): return self.call("POST", path, body)

    def stop(self):
        self.process.kill()
        self.process.wait()
