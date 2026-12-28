FROM nixos/nix:2.36.1

# From the channel, because `github:` asks an API that limits anonymous callers.
# libvirt's clients look for the daemon in /var/run.
RUN echo 'experimental-features = nix-command flakes' >> /etc/nix/nix.conf \
  && nix profile add https://channels.nixos.org/nixos-26.11/nixexprs.tar.xz#jq \
  && mkdir -p /run /var \
  && ln -s /run /var/run
