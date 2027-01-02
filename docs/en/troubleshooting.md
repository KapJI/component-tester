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
- Turn the tester on with the default contrast: disconnect the battery for a few seconds, connect it again, and then press TEST and hold it for about 3 seconds. If you can read the display now, the saved contrast is wrong. Don't save anything yet, because the tester is using the default calibration now. Go to [The display is too pale or too dark](#the-display-is-too-pale-or-too-dark) and continue with step 3 of the second list.
- If this started after flashing, the display may be [wired differently](board.md#3-check-the-display-wiring), or the firmware was not written completely. [Write it again](install.md#5-write-the-firmware) and check that both files are verified.

## The display is too pale or too dark

Change the contrast. It's a number from 0 to 63, and a higher number makes the display darker. The default is 11.

The tester saves the contrast together with the calibration that it's using at that moment. **This overwrites your saved calibration.** So follow the steps in order: they load your own calibration before you save.

**If you can read the display after turning the tester on with a brief press:**

1. Turn the tester off, and then turn it on with a brief press. This loads your calibration for the socket.
2. Open the [menu](measure.md#the-menu) and select **Contrast**.
3. Press TEST briefly to make the display darker, or hold it to make the display paler. Pause between brief presses, because two quick presses close this screen.
4. Press TEST twice quickly to return to the menu.
5. Select **Adjustment**, then **Save** and then **Socket**. Otherwise the old contrast returns the next time you turn the tester on.

**If you still can't read the display after that:**

1. Disconnect the battery for a few seconds, connect it again and turn the tester on with a brief press. If you can read the display now, the wrong contrast wasn't saved, and you don't need the other steps.
2. Otherwise disconnect the battery for a few seconds again and connect it. Then press TEST and hold it for about 3 seconds. The tester starts with a contrast of 11, but also with the default calibration instead of yours. **Don't save anything yet, because that overwrites your saved calibration with the default values.**
3. When a result or "No component" appears, press TEST twice quickly to open the menu. The tester is in [continuous mode](measure.md#measure-many-parts) now. If the socket is empty, it turns off after five attempts in total, and it goes on counting after step 4. If it turns off before you have finished, start again from step 2.
4. Select **Adjustment**, then **Load** and then **Socket**. The tester shows "done!" and uses your calibration again, and you can still read the display.
5. Press TEST twice quickly to open the menu again, and select **Contrast**. The number on the screen is the wrong contrast that you saved, and the tester applies it with your next press. If it's above 11, keep holding TEST until you can read the display well. The number goes down by one about every 0.6 seconds, so this can take half a minute. If it's below 11, press TEST briefly again and again, with a pause after each press, until you can read the display well.
6. Press TEST twice quickly. Then select **Adjustment**, **Save** and **Socket**. This saves the new contrast together with your calibration.

## It turns off right after it starts

![Screen: warning sign, Battery low, an empty battery and 4.6 volts](images/lcd/battery-low.png)

The battery is below 6.4 V. The tester shows its voltage for three seconds and turns off. Replace the battery, even if a multimeter shows more, because the voltage drops while the tester runs.

## It turns off while you're using it

Try a fresh 9 V battery first, and check that the battery clip is clean and sits firmly. What the tester shows before it turns off tells you more:

- **"Battery low":** the battery is below 6.4 V. The tester checks it before each measurement and about every 10 seconds while it shows a result or a menu.
- **No message, in the middle of a measurement:** the battery voltage probably drops for a moment. If it also happens with a fresh battery, [open an issue](#something-else).
- **"Bye!":** this is normal. The tester turns off if you don't press TEST for [60 seconds](measure.md#turning-off), if you hold TEST while it shows a result, or if it finds nothing five times in a row in [continuous mode](measure.md#measure-many-parts).

## EEPROM mismatch

![Screen: warning sign, EEPROM mismatch, Flash the .eep file](images/lcd/eeprom.png)

The firmware and the data in the EEPROM belong to different builds, for example after flashing a different language version or restoring an old backup. It can also mean that the EEPROM is damaged. The tester turns off, even if you hold TEST, because it needs these data to discharge the probes and to measure.

[Write the firmware](install.md#5-write-the-firmware) together with its `.eep` file. Both files have to be from the same ZIP or build and in the same language. This replaces your calibration with default values. You can [move the calibration](move-calibration.md) from a backup or [adjust the tester](adjust.md) again.

## Checksum Error!

The saved calibration is damaged, so the tester uses the default values instead. Adjust the tester again and save the new values, as described in [The tester shows "Checksum Error!"](adjust.md#the-tester-shows-checksum-error).

If the message appeared after you moved the calibration from a backup, one of the two addresses was wrong. [Move the calibration again](move-calibration.md#1-find-both-addresses) with the right ones.

## The values are suddenly different

- If you held TEST for more than 2 seconds when turning it on, the tester uses default values instead of your calibration. Hold TEST for about 0.3 seconds on the result screen to turn it off, and then turn it on with a brief press.
- After flashing, the calibration may be back at the default values. **Show Values** in the **Adjustment** menu shows them. Restore the full backup only if it's from exactly the same version, language and build options as the firmware that is now on the tester. The tester rejects most other backups. From another build, [move only the calibration](move-calibration.md). If you have no backup or don't know which build it's from, [adjust the tester](adjust.md) again.
- If neither applies, [check the tester itself](self-test.md).

## Small resistances or capacitances are too high

The socket and leads have a little resistance and capacitance themselves. [Adjustment](adjust.md) measures them so that the tester can subtract them. Don't forget to save the values.

## Adjustment shows "Error!"

Check the wire first. Usually it doesn't connect all three pins well enough, or something touched the pins after you removed it. Use a short solid wire, repeat the [adjustment](adjust.md#2-run-the-adjustment) and don't press TEST during the measurements. Until it succeeds, the tester keeps using the previous values.

If it fails again, [compare the readings with the limits](adjust.md#if-the-adjustment-fails). They help you find out whether the cause is the wire, the socket or the tester itself.

## A capacitor is shown as a diode

An electrolytic capacitor that leaks a lot can look like one or two diodes. Discharge it and measure it again, with the positive lead [in the hole with the higher number](capacitors.md#connect-the-capacitor). If a good capacitor of the same size is recognised, replace the first one.

## Something else

[Open an issue on GitHub](https://github.com/KapJI/component-tester/issues/new/choose) with the text on the display, the part, and photos of both sides of your board.
