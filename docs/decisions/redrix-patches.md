---
date: 2026-12-30
depends: [my-branch]
---

# redrix-patches

**Choice.** The patches of redrix-ec are permanent and not offered upstream. Upstream makes this firmware for ChromeOS, while odette runs NixOS on MrChromebox coreboot, and the patches close that gap. Two things that other forks have are deliberately not wanted:

- The override that lets the EC enter USB-PD alternate modes without the AP. odette's kernel does that.
- Patches that send MKBP events, such as those of the volume buttons and the tablet mode switch, to Linux as host events over the SCI. They were needed while coreboot did not declare the EC's interrupt to Linux, which it does again since [2026-09-30](https://github.com/MrChromebox/coreboot/commit/17c42ddb1c9), and they [can wake the laptop too early](https://github.com/acd407/chrome-ec/commit/021495ee06).

**Cost & rejected.** Every update has to carry the patches along, for as long as odette uses this firmware.

**Reopen if.** odette's kernel no longer enters alternate modes by itself, or coreboot no longer declares the EC's interrupt to Linux.
