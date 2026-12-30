# Unicorn

## unicorn-on-arm64

Version 2.0 of the emulator library, which Ubuntu 24.04 has, gets stuck in `checks/redrix-ec` on arm64 machines. Version 2.1.4, from Ubuntu 26.04, does not.

- Context: 2026-12-30; GitHub's arm64 runner
- Evidence: all sections of `checks/redrix-ec` passed there in 34 seconds with 2.1.4 from Ubuntu 26.04, and in 33 with 2.1.4 from PyPI on Ubuntu 24.04
