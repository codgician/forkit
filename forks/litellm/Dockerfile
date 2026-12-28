# The last release, because it has all that LiteLLM needs to run, plus the tools to change and test it.
FROM ghcr.io/codgician/litellm:my
USER root
RUN apk add --no-cache bash curl git ripgrep uv

ADD https://raw.githubusercontent.com/BerriAI/litellm/main/pyproject.toml https://raw.githubusercontent.com/BerriAI/litellm/main/uv.lock /opt/upstream/
RUN cd /opt/upstream \
    && uv export --quiet --frozen --no-emit-workspace --no-hashes --only-group dev --output-file dev.txt \
    && uv pip install --quiet --python /app/.venv/bin/python --requirement dev.txt

# LiteLLM itself goes. Python finds it in the current directory, which has to be the root of a
# source tree, and cannot fall back to the last release. Only the compiled extension stays, which
# is not in git: /forkit/check adds it to a tree that has none. When upstream has changed what the
# extension offers, build it from litellm/rust.
RUN cd /app/.venv/lib/python3*/site-packages \
    && mkdir /opt/release && mv litellm/rust_bridge/_rust*.so /opt/release/ \
    && rm -r litellm litellm_enterprise litellm_proxy_extras
ENV HOME=/root \
    LITELLM_LOCAL_MODEL_COST_MAP=True \
    PYTHONDONTWRITEBYTECODE= \
    PYTHONPYCACHEPREFIX=/tmp/pycache \
    PYTHONPATH=.:litellm/enterprise:litellm/proxy-extras:litellm/scripts:litellm/runtime
