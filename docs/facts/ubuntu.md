# Ubuntu

## ubuntu-sudo-preserve-env

In Ubuntu 26.04 `sudo` is sudo-rs 0.2.13, which ignores a bare `--preserve-env` and keeps only variables that are named, as in `--preserve-env=A,B`. The step "Work" gets its credentials through a bare one, so the runners stay on 24.04.

- Context: 2026-12-30; the packages of Ubuntu 26.04, not GitHub's image for runners
- Evidence: [sudo-rs 0.2.13](https://github.com/trifectatechfoundation/sudo-rs/blob/v0.2.13/src/sudo/cli/mod.rs#L670) warns that preserving the entire environment is not supported
- Probe: `docker run --rm ubuntu:26.04 bash -c 'apt-get update -qq && apt-get install -yqq sudo && readlink -f /usr/bin/sudo && dpkg -s sudo-rs'`
