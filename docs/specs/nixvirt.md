# codgician/NixVirt

What the owner's hosts rely on from the flake `github:codgician/NixVirt/my`. `checks/nixvirt` checks each need on small NixOS hosts that use `nixosModules.default`. When upstream starts to meet one by itself, its patch goes away and the need stays.

## nixvirt-aarch64-linux-hosts

An aarch64-linux NixOS host can enable `virtualisation.libvirt` from `nixosModules.default` and declare domains, which `nixvirt.service` then defines and starts. Everything the module installs or runs there is built for aarch64-linux. x86_64-linux hosts keep working and get only x86_64-linux builds.
