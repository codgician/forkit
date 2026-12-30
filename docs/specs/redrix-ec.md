# codgician/redrix-ec

Firmware for the embedded controller (EC) of odette, the owner's HP Elite Dragonfly Chromebook, whose board is called Redrix. It runs NixOS on MrChromebox coreboot, while upstream makes this firmware for ChromeOS. These patches close that gap, so they are permanent and not offered upstream.

The owner's [nur-packages](https://github.com/codgician/nur-packages) follow `my` and build it into the coreboot that they flash. They flash both together, by hand and when it suits them. So `my` only has to be right: the RW image must build and fit its flash region, and it can count on current MrChromebox coreboot. The owner needs no word about new versions.

Two things that other forks have are deliberately not wanted:

- The override that lets the EC enter USB-PD alternate modes without the AP. odette's kernel does that.
- Patches that send MKBP events, such as those of the volume buttons and the tablet mode switch, to Linux as host events over the SCI. They were needed while coreboot did not declare the EC's interrupt to Linux, which it does again since [2026-09-30](https://github.com/MrChromebox/coreboot/commit/17c42ddb1c9), and they [can wake the laptop too early](https://github.com/acd407/chrome-ec/commit/021495ee06).

## redrix-backlight-sysjump

The keyboard backlight can be set, turned off and read back from Linux. The EC starts with its RO image and jumps to the RW image while the AP is already on. Upstream sets up the backlight only when the AP starts, so after such a sysjump nothing controls it. The patch comes from acd407/chrome-ec.

## redrix-charge-limit

The laptop charges with what its charger can give, and is not throttled for lack of power. After a USB-PD contract the charger has to end up at the contract's input limit. In upstream it can stay at the standby limit for the whole contract, when the ceiling is forced down while the charge manager is refreshing. Forced to the standby limit at that moment, the charger stays there until the ceiling is raised, which restores the contract's limit.

## redrix-pch-wake

Opening the lid wakes the laptop. MrChromebox coreboot 2612 and later expects that on the dedicated PCH wake pin, `EC_PCH_WAKE_R_ODL`. MKBP events keep their own interrupt pin, `EC_PCH_INT_ODL`, and neither signal moves the other's pin: a shared pin floods Linux with interrupts. The patch comes from [MrChromebox/chrome-ec](https://github.com/MrChromebox/chrome-ec/commit/063d66e012cd).
