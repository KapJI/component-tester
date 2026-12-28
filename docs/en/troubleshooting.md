# Troubleshooting

## No component

![Screen: No component, Press TEST](images/none.png)

The tester found nothing between the three pins.

- Check that the lever is closed and that the leads are clean and in holes with **different numbers**.
- The part may be broken. Try one that you know is good.
- The part may be outside the range. Very small capacitors, very large resistors, crystals and integrated circuits are not recognised.
- The tester uses 5 V at most. It shows a Zener diode for a higher voltage as an ordinary diode, and some LEDs with several chips in series as nothing.

## Battery?

![Text screen: Battery?, pin 3 with 765 millivolts](images/battery.png)

There's a voltage at the pin shown, here 0.765 V at pin 3, and the tester can't discharge it. This is about the part in the socket, not the battery of the tester. It's usually a charged capacitor. If there are other values above this message, they were measured before the problem appeared, so don't rely on them.

Take the part out, discharge it with a resistor, check it with a multimeter and measure again. If the message also appears with an empty socket, the tester may be damaged.

## The display stays empty

- Try a fresh 9 V battery.
- If this started after flashing, the display may be [wired differently](board.md#3-check-the-display-wiring), or the firmware was not written completely. Flash it again and let the programmer verify it.
- If you see faint pixels, change **Contrast** in the menu.

## It turns off right after it starts

The battery is below 6.4 V. Replace it, also if a multimeter shows more, because the voltage drops while the tester runs.

Turning off [after 60 seconds](measure.md#turning-off) is normal.

## EEPROM mismatch

![Text screen: EEPROM mismatch, Flash .eep file](images/eeprom.png)

The firmware and the data in the EEPROM belong to different builds, for example after you changed the language or restored an old backup. It can also mean that the EEPROM is damaged. The tester turns off to avoid wrong readings.

Write the `.eep` file that was built together with the firmware. This replaces your calibration with default values. You can [move the calibration](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#move-the-calibration-to-another-layout) from a backup or [adjust the tester](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#adjust-the-tester) again.

To use the tester before that, hold TEST for more than 2 seconds when you turn it on. It starts after the message with default values instead of your calibration, and some texts can be wrong.

## The values are suddenly different

- If you held TEST for more than 2 seconds when turning it on, the tester uses default values instead of your calibration. Turn it off and on again with a brief press.
- After flashing, the calibration may be back at the default values. **Show Values** in the menu shows them. Restore the full backup only if it comes from a build with the same EEPROM layout, because other data can cause an EEPROM mismatch or wrong readings. From another layout, [move only the calibration](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#move-the-calibration-to-another-layout). If you have no backup or don't know which build it's from, [adjust the tester](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#adjust-the-tester) again.

## Small resistances or capacitances are too high

The socket and leads have a little resistance and capacitance themselves. [Adjustment](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#adjust-the-tester) measures them so that the tester can subtract them. Don't forget to save the values.

## Adjustment shows "Error!"

The previous values are kept. Usually the connection between the pins wasn't good enough or something was touching them. Use a short solid wire that connects all three pins, and don't press TEST during the measurements. See the [adjustment steps](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#adjust-the-tester).

## A capacitor is shown as a diode

An electrolytic capacitor that leaks a lot can look like one or two diodes. Discharge it and measure it again, also the other way round. If a good capacitor of the same size is recognised, replace the first one.

## Something else

[Open an issue on GitHub](https://github.com/KapJI/component-tester/issues) with the text on the display, the part, and photos of both sides of your board.
