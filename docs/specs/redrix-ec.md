# codgician/redrix-ec

Firmware for the embedded controller (EC) of odette, the owner's HP Elite Dragonfly Chromebook, whose board is called Redrix. It runs NixOS on MrChromebox coreboot, while upstream makes this firmware for ChromeOS. These patches close that gap, so they are permanent and not offered upstream. The owner builds the firmware from `my` and flashes it by hand, so the RW image must build and fit its flash region.

The override that other forks have, which lets the EC enter USB-PD alternate modes without the AP, is deliberately not wanted: odette's kernel does that.

## redrix-mkbp-awake

The side volume buttons, the tablet mode switch and other things that the EC reports as MKBP events reach Linux. The EC announces them with a GPIO interrupt, which MrChromebox coreboot did not pass on to Linux. So every such event also sets the MKBP host event, while the AP is awake as well as in suspend. The GPIO still fires too.

This patch and `redrix-mkbp-sci-mask` work around that, at a price: a host event that is left over can [wake the laptop too early](https://github.com/acd407/chrome-ec/commit/021495ee06) after it was suspended. coreboot passes the interrupt on again since [2026-09-30](https://github.com/MrChromebox/coreboot/commit/17c42ddb1c9), so both patches can go when the owner agrees.

## redrix-mkbp-sci-mask

The SCI is what carries the host event above to Linux, so it has to be enabled in the SCI mask after the EC starts and after every resume, from S3 and from S0ix. The other events in the mask at that moment stay enabled. An MKBP event that is pending on resume is not lost.

## redrix-backlight-sysjump

The keyboard backlight can be set, turned off and read back from Linux. The EC starts with its RO image and jumps to the RW image while the AP is already on. Upstream sets up the backlight only when the AP starts, so after such a sysjump nothing controls it.

## redrix-charge-limit

The laptop charges with what its charger can give, and is not throttled for lack of power. After a USB-PD contract the charger has to end up at the contract's input limit. In upstream it can stay at the standby limit for the whole contract, when the ceiling is forced down while the charge manager is refreshing. Forced to the standby limit at that moment, the charger stays there until the ceiling is raised, which restores the contract's limit.

## redrix-pch-wake

Opening the lid wakes the laptop. MrChromebox coreboot 2612 and later expects that on the dedicated PCH wake pin, `EC_PCH_WAKE_R_ODL`. MKBP events keep their own interrupt pin, `EC_PCH_INT_ODL`, and neither signal moves the other's pin: a shared pin floods Linux with interrupts.
