# codgician/NixVirt

The owner's hosts use the flake `github:codgician/NixVirt/my`. `checks/nixvirt` checks each section on small NixOS hosts that use `nixosModules.default`.

## nixvirt-aarch64-linux-hosts

An aarch64-linux NixOS host can enable `virtualisation.libvirt` from `nixosModules.default` and declare domains, which `nixvirt.service` then defines and starts. Everything the module installs or runs there is built for aarch64-linux. x86_64-linux hosts keep working and get only x86_64-linux builds.

Upstream uses x86_64-linux builds everywhere, so on an Arm host `nixvirt.service` gets a script that cannot run.

- Upstream: offered in https://github.com/AshleyYakeley/NixVirt/pull/116. Its changes to workflows stay out of `my`.
