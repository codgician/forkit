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

What this repository needs from the owner waits in a single issue, [#22](https://github.com/codgician/forkit/issues/22). Its text says what that is now, and changes without notifying them. It stays open when nothing is needed, and no other issue is opened. When the owner comments, a session starts at once and answers there.

GitHub notifies them of two things only:

- **A comment.** It answers them, or it says once that something they use is broken or about to break and only they can solve it.
- **A failed run.** The workflow `Overdue` fails on Mondays if a fork has been behind upstream for more than a week, also when `Duty` no longer runs at all. `Duty` fails only if it did not get through what their comment asked for.

When anything else goes wrong in `Duty`, only the job is marked as failed. The next session sees that and makes up for it.
