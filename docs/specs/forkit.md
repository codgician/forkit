# codgician/forkit

## forkit-consumers

The owner's machines and other repositories rely on `my` of every fork, also of one that has no patch at the moment.

- **litellm:** Everything the owner does with models goes through their gateway, `dendro.codgician.me`, and so does your own work. It is `ghcr.io/codgician/litellm:my` on an arm64 host with [this configuration](https://github.com/codgician/serenitea-pot/tree/main/modules/nixos/services/litellm). It brings back every answer whole, streamed or not.
- **nixvirt:** The owner declares the virtual machines of their hosts in NixOS, with the flake `github:codgician/NixVirt/my`: on fischl and jahoda, which are x86_64-linux, and on sandrone, which is aarch64-linux.
- **proxmox-nixos:** paimon, one of the owner's hosts, runs Proxmox VE on NixOS with the flake `github:codgician/proxmox-nixos/my`.
- **redrix-ec:** This is the firmware for the embedded controller (EC) of odette, the owner's HP Elite Dragonfly Chromebook, whose board is called Redrix. The owner's [nur-packages](https://github.com/codgician/nur-packages) follow `my` and build it into the coreboot that they flash. They flash both together, by hand and when it suits them, and need no word about new versions. So `my` only has to be right: the RW image must build and fit its flash region, and it can count on current MrChromebox coreboot.

## forkit-current

What this repository pins, such as workflow actions, the base images of the checks and the models in `harness/`, is current. Nothing goes stale for months without anyone noticing, because the owner wants to forget about this repository as well.

## forkit-one-issue

The owner hears from this repository in a single issue. Its text is what it needs from them now. The text is updated in place, and the issue is closed when there is nothing left. When they comment, a session starts at once and answers there.

If upstream has been waiting for a week, the workflow fails, and GitHub mails that to the owner.
