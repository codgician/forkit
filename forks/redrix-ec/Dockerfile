FROM ubuntu:24.04

# setuptools has the distutils that unicorn 2.0 imports.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates \
      gawk \
      g++ \
      gcc \
      gcc-arm-none-eabi \
      git \
      libc6-dev \
      libncurses-dev \
      libssl-dev \
      make \
      pkg-config \
      python3 \
      python3-pyelftools \
      python3-setuptools \
      python3-unicorn \
 && rm -rf /var/lib/apt/lists/*

# The EC's host tests compile against this library.
ENV CRYPTOC_DIR=/opt/cryptoc
RUN git clone https://chromium.googlesource.com/chromiumos/third_party/cryptoc "$CRYPTOC_DIR" \
 && git -C "$CRYPTOC_DIR" checkout --detach 0dd679081b9c8bfa2583d74e3a17a413709ea362
