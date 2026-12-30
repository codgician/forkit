# codgician/redrix-ec

## redrix-backlight-sysjump

The keyboard backlight can be set, turned off and read back from Linux. The EC starts with its RO image and jumps to the RW image while the AP is already on. Upstream sets up the backlight only when the AP starts, so after such a sysjump nothing controls it. The patch comes from acd407/chrome-ec.

- Upstream: not offered, it makes this firmware for ChromeOS.

## redrix-charge-limit

The laptop charges with what its charger can give, and is not throttled for lack of power. After a USB-PD contract the charger has to end up at the contract's input limit. In upstream it can stay at the standby limit for the whole contract, when the ceiling is forced down while the charge manager is refreshing. Forced to the standby limit at that moment, the charger stays there until the ceiling is raised, which restores the contract's limit.

- Upstream: not offered, it makes this firmware for ChromeOS.

## redrix-pch-wake

Opening the lid wakes the laptop. MrChromebox coreboot 2612 and later expects that on the dedicated PCH wake pin, `EC_PCH_WAKE_R_ODL`. MKBP events keep their own interrupt pin, `EC_PCH_INT_ODL`, and neither signal moves the other's pin: a shared pin floods Linux with interrupts. The patch comes from [MrChromebox/chrome-ec](https://github.com/MrChromebox/chrome-ec/commit/063d66e012cd).

- Upstream: not offered, it makes this firmware for ChromeOS.
