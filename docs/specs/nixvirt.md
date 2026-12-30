# codgician/NixVirt

## nixvirt-aarch64-linux-hosts

sandrone's virtual machines are defined and started like those of the other hosts: `virtualisation.libvirt` from `nixosModules.default` declares them, and `nixvirt.service` does the rest. Upstream uses x86_64-linux builds on every host, so on sandrone the service gets a script that cannot run there. Nothing changes for x86_64-linux hosts.

- Upstream: offered in https://github.com/AshleyYakeley/NixVirt/pull/116. Its changes to workflows stay out of `my`.
