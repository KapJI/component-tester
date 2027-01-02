---
icon: lucide/circle-help
---

# Troubleshooting

## No component

![Screen: two open contacts, No component, Press TEST, and below a line Twice for menu](images/lcd/none.png)

The tester found nothing between the three pins. Press TEST once to measure again, or twice quickly to open the [menu](measure.md#the-menu).

- Check that the lever is closed and that the leads are clean and in holes with **different numbers**.
- The part may be broken. Try one that you know is good.
- The part may be outside the range. Very small capacitors, very large resistors, crystals and integrated circuits are not recognised. See [what the tester can't test](parts.md#what-it-cant-test) for more examples.
- The tester uses 5 V at most. It shows a [Zener diode](diodes.md#zener-diodes) for a higher voltage as an ordinary diode, and some LEDs with several chips in series as nothing.

## Remove part

![Screen: warning sign, Remove part, pin 3 with 765 millivolts](images/lcd/discharge-failed.png)

There's a voltage at the pin shown, here 0.765 V at pin 3, and the tester can't discharge it. It's usually a charged capacitor. If the tester has already measured something about the part, it doesn't show these values, because they may be wrong.

Take the part out, discharge it with a resistor, check it with a multimeter and measure again. If the warning also appears with an empty socket, the tester may be damaged. After a charged capacitor, [check the tester](self-test.md).

## The display stays empty

- Try a fresh 9 V battery.
- If this started after flashing, the display may be [wired differently](board.md#3-check-the-display-wiring), or the firmware was not written completely. [Write it again](install.md#5-write-the-firmware) and check that both files are verified.
- If you see faint pixels, change **Contrast** in the menu.

## It turns off right after it starts

![Screen: warning sign, Battery low, an empty battery and 4.6 volts](images/lcd/battery-low.png)

The battery is below 6.4 V. The tester shows its voltage for three seconds and turns off. Replace the battery, even if a multimeter shows more, because the voltage drops while the tester runs.

Turning off [after 60 seconds](measure.md#turning-off) is normal.

## EEPROM mismatch

![Screen: warning sign, EEPROM mismatch, Flash the .eep file](images/lcd/eeprom.png)

The firmware and the data in the EEPROM belong to different builds, for example after flashing a different language version or restoring an old backup. It can also mean that the EEPROM is damaged. The tester turns off, even if you hold TEST, because it needs these data to discharge the probes and to measure.

[Write the firmware](install.md#5-write-the-firmware) together with its `.eep` file. Both files have to be from the same ZIP or build and in the same language. This replaces your calibration with default values. You can [move the calibration](move-calibration.md) from a backup or [adjust the tester](adjust.md) again.

## The values are suddenly different

- If you held TEST for more than 2 seconds when turning it on, the tester uses default values instead of your calibration. Hold TEST for about 0.3 seconds on the result screen to turn it off, and then turn it on with a brief press.
- After flashing, the calibration may be back at the default values. **Show Values** in the **Adjustment** menu shows them. Restore the full backup only if it comes from exactly the same version and language, because the tester refuses most others. From another version, [move only the calibration](move-calibration.md). If you have no backup or don't know which build it's from, [adjust the tester](adjust.md) again.
- If neither applies, [check the tester itself](self-test.md).

## Small resistances or capacitances are too high

The socket and leads have a little resistance and capacitance themselves. [Adjustment](adjust.md) measures them so that the tester can subtract them. Don't forget to save the values.

## Adjustment shows "Error!"

The previous values are kept. Usually the connection between the pins wasn't good enough or something was touching them. Use a short solid wire that connects all three pins, and don't press TEST during the measurements. See the [adjustment steps](adjust.md).

## A capacitor is shown as a diode

An electrolytic capacitor that leaks a lot can look like one or two diodes. Discharge it and measure it again, with the positive lead [in the hole with the higher number](capacitors.md#connect-the-capacitor). If a good capacitor of the same size is recognised, replace the first one.

## Something else

[Open an issue on GitHub](https://github.com/KapJI/component-tester/issues/new/choose) with the text on the display, the part, and photos of both sides of your board.
