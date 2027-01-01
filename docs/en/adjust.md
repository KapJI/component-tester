---
icon: lucide/sliders-horizontal
---

# Adjust the tester

The socket, its connections and the microcontroller have a small resistance and capacitance of their own, which affect the readings. **Adjustment** measures them so that the tester can subtract them from each result. Run it after installing the firmware on a new tester, or if you have no saved calibration to restore.

## What you need

- A good battery.
- Short pieces of solid wire to connect holes 1, 2 and 3 with each other.
- A **film capacitor** between 100 nF and 3.3 µF. If you don't have one, skip step 1. Once you have one, repeat the whole adjustment from step 1.

Disconnect the programmer and remove any part from the socket.

Turn the tester on with a brief press. Don't run the adjustment in [continuous mode](measure.md#measure-many-parts), because the new values then disappear after 3 seconds. If the tester is already in this mode, turn it off, and then turn it on with a brief press.

This page shows the screens and names of the English firmware. For the Russian ones, see the Russian guide.

## 1. Measure the capacitor

[Measure](measure.md) the film capacitor three times and then **remove it**. The adjustment can fail if a part is still in the socket.

These measurements set the tester's internal voltage offsets, so the first readings may be slightly off. The offsets are only saved together with the adjustment in step 3. If the tester [turns off](measure.md#turning-off) before you save, repeat the three measurements.

## 2. Run the adjustment

1. If the tester is off, turn it on with a brief press and wait for a result or "No component". If the tester turned off after you measured the capacitor but before you saved the adjustment, repeat step 1 first. Press TEST twice quickly to open the menu. Press it briefly until `*` marks **Adjustment**, and then hold it to select the item. Release the button when the menu disappears. The adjustment menu opens:

    ![Menu screen: Adjustment, with Start marked by an asterisk, Save, Load, Show Values and Back](images/lcd/adjust-menu.png)

2. **Start** is already marked. Hold TEST to select it.
3. When the tester shows "Create Short Circuit!", connect holes 1, 2 and 3 with the wire and close the lever. The measurements start automatically. If the message stays on the screen, check that the wire has good contact in all three holes. If the message remains after you try another wire, see the [possible causes](self-test.md#if-a-value-is-different).

    ![Text screen: Create Short Circuit!](images/lcd/adjust-connect.png)

4. Don't press TEST until the new values appear. A press can skip readings, and the adjustment fails if even one is missing.
5. When the tester shows "Remove Short Circuit!", remove the wire. Don't touch the socket again until the tester has finished.

    ![Text screen: Remove Short Circuit!](images/lcd/adjust-disconnect.png)

If the tester shows "Error!", it keeps using the previous values. The possible causes are [described below](#if-the-adjustment-fails).

## 3. Save the values

After a successful adjustment, the tester shows the new values. Write down Ri-, Ri+, C0 and R0, and then press TEST. The **Save** menu opens:

![Menu screen: Save, with Socket marked by an asterisk, Leads and Back](images/lcd/adjust-save.png)

Check that `*` marks **Socket**, and then hold TEST to save the values there. The tester loads them whenever you turn it on with a brief press. **Leads** stores a separate adjustment for [test leads](#test-leads-and-clips).

After saving, the tester returns to the main menu.

Unsaved values are lost when the tester turns off. It [turns itself off](measure.md#turning-off) if a menu is open and you don't press anything for 60 seconds, except in continuous mode. As long as it stays on and you don't load other values, you can also save the new ones later: select **Adjustment** and then **Save**.

## 4. Check the saved values

Turn the tester off and on again to make sure that it loads your adjustment:

1. Select **Exit** in the main menu. The tester shows "done!".
2. Hold TEST for about 0.3 seconds to turn the tester off.
3. Turn it on with a brief press. If you hold the button, the tester can start without your saved values.
4. When the tester shows "No component", open the menu and select **Adjustment** and then **Show Values**. Ri-, Ri+, C0 and R0 must match the values you wrote down.

If you wrote down different values but the tester shows 20.0 Ω, 22.0 Ω, 43 pF and 0.20 Ω, it's using the default values. Your adjustment wasn't saved or loaded. This screen is an example, and your values may be different:

![Text screen: Ri- 20.2 ohms, Ri+ 24.3 ohms, C0 40 picofarads, R0 0.20 ohms, Vref 1101 millivolts, Vcc 5011 millivolts with a star, AComp 0 millivolts](images/lcd/adjust-values.png)

| Value | Meaning |
| --- | --- |
| Ri-, Ri+ | Internal resistance of the microcontroller's outputs when they are low (Ri-) and high (Ri+) |
| C0 | Capacitance of the socket and its connections |
| R0 | Resistance of the socket and its connections |
| Vref | Reference voltage in the microcontroller |
| Vcc | Supply voltage. The star means that the tester measured it with the more accurate voltage reference on the board |
| AComp | Offset voltage of the microcontroller's comparator |

Then measure a few parts with known values. The adjustment makes the biggest difference for small resistances and capacitances.

## If the adjustment fails

Press TEST to close the "Error!" message and return to the main menu. Then run the adjustment again and watch the readings. The first line starts with the step, such as A2. The tester takes five measurements in each step, about one per second. Between A2 and A4 it asks you to remove the wire.

The adjustment only succeeds if all four conditions are met:

| Step | What the tester measures | Condition |
| --- | --- | --- |
| A2 R0 | Resistance between the connected holes, for each pair | Every reading is below 1.5 Ω |
| A4 Ri- | Voltage drop across the microcontroller's output when it's low, for each hole | The average resistance of the outputs is below 25 Ω. With a 5 V supply, the average reading is then below about 170 mV |
| A5 Ri+ | Voltage drop across the microcontroller's output when it's high, for each hole | The average resistance of the outputs is below 28 Ω. With a 5 V supply, the average reading is then below about 190 mV |
| A6 C0 | Capacitance between the open holes, for each pair | Every reading is 100 pF or less |

A `-` instead of a value means that the measurement failed. In step A6, it also appears if the capacitance is above 100 pF.

Compare the readings of each step with the table. These are the likely causes:

- **A2: poor contact.** Use a shorter wire, and check that it's clean and held firmly. If the readings of two pairs are too high, the hole that both pairs share is the likely cause. For 1-2 and 1-3, that's hole 1. With test leads, check the clips or use shorter leads. If another wire doesn't help, clean the socket and check its solder joints.
- **A4 or A5: a fault in the tester.** The holes aren't connected in these steps, so the wire and the test leads don't affect the readings. Repeat the adjustment. If the same step again shows a much higher reading for the same hole than for the other two, the microcontroller's output for that hole is probably damaged. In that case, don't rely on the tester's readings.
- **A6: something connects the holes, or their capacitance is too high.** Remove everything from the socket, clean it, let it dry and don't touch it during the measurements. With test leads, keep the clips apart or use shorter leads. If a clean, empty socket doesn't help, run the [self-test](self-test.md).
- **All readings are within the limits, or there were none.** TEST was probably pressed before the adjustment finished.

## When to adjust again

- You installed the firmware and didn't [move your old calibration](move-calibration.md).
- The tester showed ["Checksum Error!"](#the-tester-shows-checksum-error).
- You repaired the socket or its connections, or replaced the microcontroller.
- Good parts with a small resistance or capacitance no longer read close to their marked values.

If you only replace the test leads, repeat just the [adjustment with the test leads](#adjust-with-the-test-leads).

## Test leads and clips

Some parts don't fit into the socket, for example because their leads are too thick. You can connect them with three test leads with clips, one each in holes 1, 2 and 3.

Test leads have their own resistance and capacitance, which are included in the result. Small resistances, small capacitances and the ESR of capacitors then read too high. The adjustment of the socket doesn't correct this, so the tester can store a separate one for the test leads.

**Before you connect the clips, remove the part from its circuit and discharge any capacitors**, as you would [for the socket](measure.md#before-you-connect-a-part). Don't attach the clips to a part that is still on a board. The test leads don't protect the tester.

### Adjust with the test leads

First adjust the tester without the test leads and save the values to **Socket**, as described above. If you measured the film capacitor before that, you don't need to measure it again for the test leads. The voltage offsets were saved together with the adjustment of the socket.

Whenever you adjust the socket again, repeat the adjustment with the test leads too. Otherwise **Leads** keeps the old values.

1. Turn the tester on with a brief press so that it loads the adjustment of the socket.
2. Put the test leads into holes 1, 2 and 3 and close the lever. Use three leads of the same type and length, because the tester subtracts the same values for every pair of holes. Keep them short, because the [limits for resistance and capacitance](#if-the-adjustment-fails) include the test leads.
3. [Run the adjustment](#2-run-the-adjustment), but use the clips instead of the wire. When the tester shows "Create Short Circuit!", connect all three clips with each other. When it shows "Remove Short Circuit!", separate them so that they don't touch each other or anything else.
4. When the new values appear, press TEST. In the **Save** menu, **Socket** is marked first. Don't select it, because that overwrites the adjustment of the socket. Press TEST briefly to move `*` to **Leads**, and then hold TEST to select it.

### Switch between socket and test leads

The tester **never loads the adjustment of the test leads when it starts**. If you turn it on with a brief press, it loads **Socket**, even if it turned itself off before. To measure with the test leads:

1. Open the menu and select **Adjustment** and then **Load**.
2. Press TEST briefly to move `*` to **Leads**, and then hold TEST to select it. The menu closes and the tester shows "done!". If it shows ["Checksum Error!"](#the-tester-shows-checksum-error) instead, the saved values are damaged.
3. Press TEST to measure the part.

To see which values the tester is using, select **Adjustment** and then **Show Values**.

Before you measure in the socket without the test leads again, load **Socket**, or turn the tester off and on again with a brief press. With **Leads**, the tester subtracts too much, so small values read too low, show 0 or don't appear at all.

If you haven't saved an adjustment for the test leads yet, **Leads** contains the default values.

## The tester shows "Checksum Error!"

The saved values are damaged, so the tester can't use them. It doesn't return to the previous values either: **it uses the default values instead**. Small resistances and capacitances are less accurate with them.

The message appears in two cases:

- **When you load Socket or Leads.** The message stays until you press TEST, and then the main menu opens again. If you don't press anything for 60 seconds, the tester turns off, [as it does in a menu](measure.md#turning-off). It stays on in continuous mode.
- **When you turn the tester on and Socket is damaged.** After 2 seconds the tester continues with the default values.

Repeat the adjustment and save it under the same name, **Socket** or **Leads**. The new values replace the damaged ones.

- **Socket:** start by [measuring the film capacitor](#1-measure-the-capacitor), because the voltage offsets were reset too. Then [run the adjustment](#2-run-the-adjustment).
- **Leads:** repeat the [adjustment with the test leads](#adjust-with-the-test-leads). Until then, you can load **Socket** and measure parts in the socket.

---

The sections about a failed adjustment and test leads are based on the firmware's source code and on sections 3.1.34 to 3.1.36 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The limits come from the code: the manual gives 29 Ω for Ri+, but the firmware only accepts values below 28 Ω. The voltages for A4 and A5 are calculated from these limits. All menu steps, and saving and loading both adjustments, were checked in the simulator. The adjustment hasn't been tried with real test leads.
