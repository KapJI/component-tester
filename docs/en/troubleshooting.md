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
- The saved contrast may be wrong. Go to [The display is too pale or too dark](#the-display-is-too-pale-or-too-dark) and use the steps for a display that you can't read.
- If this started after flashing, the display may be [wired differently](board.md#3-check-the-display-wiring), or the firmware was not written completely. Writing it again **replaces your calibration with default values**. So start at [Connect the programmer](install.md#3-connect-the-programmer), and make a backup before you write. At the end, check that both files are verified.

## The display is too pale or too dark

Change the contrast. It's a number from 0 to 63, and a higher number makes the display darker. The default is 11.

**Empty the socket first, and don't save anything until the tester has loaded your calibration.** **Save** stores the contrast together with the calibration that the tester is using at that moment, and both replace what was in **Socket**. If "Checksum Error!" appears, don't save, and [read this first](#checksum-error).

**If you can read the display after a normal start:**

1. Turn the tester off, and then turn it on with a brief press. This loads your calibration.
2. When "No component" appears, press TEST twice quickly to open the menu.
3. Select **Contrast**, and then release TEST.
4. Change the number. A brief press adds 1, and holding TEST subtracts 1 about every 0.6 seconds. Pause between brief presses.
5. When you can read the display clearly, pause, and then press TEST twice quickly to return to the menu.
6. Select **Adjustment**, then **Save** and then **Socket**.

**If you can't read the display after a normal start:**

1. Disconnect the battery for a few seconds.
2. Connect it again, and turn the tester on with a brief press. If you can read the display now, the wrong contrast wasn't saved, and you don't need the other steps.
3. Disconnect the battery for a few seconds again, and then connect it.
4. Press TEST and hold it for about 3 seconds. The tester starts with the default contrast and the default calibration. If you still can't read the display, stop here, save nothing, and check [the other possible causes](#the-display-stays-empty).
5. When "No component" appears, press TEST twice quickly to open the menu.
6. Select **Adjustment**, then **Load** and then **Socket**.
7. Wait for "done!". The tester is using your calibration again.
8. Press TEST twice quickly to open the menu again.
9. Select **Contrast**, and then release TEST. The screen shows the number that you saved, but the display still has a contrast of 11. Your next press changes the number and applies it.
10. If the number is above 11, hold TEST. If it's below 11, press TEST briefly several times, with pauses. Stop when you can read the display clearly. From 63, this takes about half a minute.
11. Pause, and then press TEST twice quickly to return to the menu.
12. Select **Adjustment**, then **Save** and then **Socket**.

During these steps, the tester is in [continuous mode](measure.md#measure-many-parts) and turns off after it finds nothing five times in a row. After step 7, you may have only about 3 seconds to open the menu. If it turns off, start again from step 3.

## It turns off right after it starts

![Screen: warning sign, Battery low, an empty battery and 4.6 volts](images/lcd/battery-low.png)

The battery is below 6.4 V. The tester shows its voltage for three seconds and turns off. Replace the battery, even if a multimeter shows more, because the voltage drops while the tester runs.

## It turns off while you're using it

Try a fresh 9 V battery, and check that the battery clip is clean and fits firmly. The last message on the display helps to narrow down the cause:

- **"Battery low":** the battery is below 6.4 V. The tester checks it before each measurement, and about every 10 seconds while it waits for you to press TEST.
- **No message:** the power may have been interrupted for a moment. If this also happens with a fresh battery and a firm clip, [open an issue](#something-else).
- **"Bye!" without "Battery low" before it:** this is normal. The tester turns off if you hold TEST while it shows a result, or if a result or menu is open and you don't press TEST for [60 seconds](measure.md#turning-off). In [continuous mode](measure.md#measure-many-parts), there's no such limit, but the tester turns off after it finds nothing five times in a row.

## EEPROM mismatch

![Screen: warning sign, EEPROM mismatch, Flash the .eep file](images/lcd/eeprom.png)

The firmware and the data in the EEPROM belong to different builds, for example after flashing a different language version or restoring an old backup. It can also mean that the EEPROM is damaged. The tester turns off, even if you hold TEST, because it needs these data to discharge the probes and to measure.

To fix this, write the firmware and its `.eep` file again. This **replaces your calibration with default values**. So start at [Connect the programmer](install.md#3-connect-the-programmer), make a [backup](install.md#4-back-up-the-tester), and then [write both files](install.md#5-write-the-firmware). Both files have to be from the same ZIP or build and in the same language. Afterwards you can [move the calibration](move-calibration.md) from a backup or [adjust the tester](adjust.md) again.

## Checksum Error!

The saved calibration is damaged, and the tester is using default values instead. [Checksum Error! on the adjustment page](adjust.md#the-tester-shows-checksum-error) explains what to do.

If you have just moved the calibration from a backup, don't write anything yet. First [check both addresses](move-calibration.md#1-find-both-addresses).

## The values are suddenly different

- If you held TEST for more than 2 seconds when turning it on, the tester uses default values instead of your calibration. Hold TEST for about 0.3 seconds on the result screen to turn it off, and then turn it on with a brief press.
- After flashing, the calibration may be back at the default values. **Show Values** in the **Adjustment** menu shows them. Write back the whole EEPROM backup only if it's from exactly the same version, language and build options as the firmware that is now on the tester. Build options can change or move the data even within one version and language. The tester rejects most backups that don't match. Otherwise [move only the calibration](move-calibration.md), if that page covers both builds. If it doesn't, or if you have no backup, [adjust the tester](adjust.md) again.
- If neither applies, [check the tester itself](self-test.md).

## Small resistances or capacitances are too high

The socket and leads have a little resistance and capacitance themselves. [Adjustment](adjust.md) measures them so that the tester can subtract them. Don't forget to save the values. Test leads need [their own adjustment](adjust.md#adjust-with-the-test-leads).

## Adjustment shows "Error!"

Check the wire first. It may have made poor contact with one of the three pins, or something may have touched the pins after you removed the wire. Use a short solid wire, repeat the [adjustment](adjust.md#2-run-the-adjustment) and don't press TEST during the measurements. Until it succeeds, the tester keeps using the previous values.

If it fails again, [compare the readings with the limits](adjust.md#if-the-adjustment-fails). They help you find out whether the cause is the wire, the socket or the tester itself.

## A capacitor is shown as a diode

An electrolytic capacitor that leaks a lot can look like one or two diodes. Discharge it and measure it again, with the positive lead [in the hole with the higher number](capacitors.md#connect-the-capacitor). If a good capacitor of the same size is recognised, replace the first one.

## Something else

[Open an issue on GitHub](https://github.com/KapJI/component-tester/issues/new/choose) with the text on the display, the part, and photos of both sides of your board.
