# codgician/redrix-ec

What the owner's Redrix Chromebook, which runs mainline Linux on MrChromebox coreboot, relies on from the EC firmware built from the `my` branch. The owner builds and flashes it by hand, so the RW image must build and fit its flash region. The override that other forks have, which lets the EC enter USB-PD alternate modes without the AP, is deliberately not wanted.

## redrix-mkbp-awake

Every MKBP event that interrupts the AP also sets the MKBP host event, while the AP is awake as well as in suspend. The GPIO interrupt still fires too. Linux on this machine may ignore the GPIO.

## redrix-mkbp-sci-mask

The MKBP host event is enabled in the SCI mask after the EC starts and after every resume, from S3 and from S0ix. The other events in the mask at that moment stay enabled.

## redrix-backlight-sysjump

After a sysjump while the AP is on, the host can still set the keyboard backlight, turn it off and read it back.

## redrix-charge-limit

After a USB-PD contract the charger ends up at the contract's input limit, not at the standby limit. This also holds when the ceiling is forced to the standby limit while the charge manager is refreshing: the charger then stays at that limit until the ceiling is raised, which restores the contract's limit.

## redrix-pch-wake

The EC wakes the AP through the dedicated PCH wake pin, `EC_PCH_WAKE_R_ODL`, which MrChromebox coreboot 2612 and later need. MKBP events keep their own interrupt pin, `EC_PCH_INT_ODL`, and neither signal moves the other's pin.
