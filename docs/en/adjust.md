---
icon: lucide/sliders-horizontal
---

# Adjust the tester

The socket, its connections and the chip itself have a little resistance and capacitance. **Adjustment** measures them so that the tester can subtract them from the readings. Do this after installing the firmware on a new tester, or if you have no calibration to restore.

## What you need

- A good battery.
- Short pieces of solid wire that connect all three numbers of the socket with each other.
- A **film capacitor** between 100 nF and 3.3 µF. Without one you can skip the first step and repeat everything later.

Disconnect the programmer and take the part out of the socket.

The pictures and names on this page are from the English firmware. For Russian screen labels and screenshots, see the Russian guide.

## 1. Measure the capacitor

[Measure](measure.md) the film capacitor three times and then **take it out**, because the adjustment can fail with a part connected. This sets the voltage offsets, so the first readings may be slightly off.

## 2. Run Adjustment

1. Press TEST twice, quickly, to open the menu. Tap TEST to move to **Adjustment** and hold it to select. When the screen goes blank, release TEST. Another menu opens:

    ![Menu screen: Adjustment, with Start marked by an asterisk, Save, Load, Show Values and Back](images/lcd/adjust-menu.png)

2. **Start** is already marked in it. Hold TEST again to select it.
3. Wait until the tester shows "Create Short Circuit!". Then connect holes 1, 2 and 3 with the wire and close the lever.

    ![Text screen: Create Short Circuit!](images/lcd/adjust-connect.png)

4. Don't press TEST while it measures, because skipped readings make the adjustment fail.
5. When it shows "Remove Short Circuit!", take the wire out. Don't touch the socket until the tester has finished.

    ![Text screen: Remove Short Circuit!](images/lcd/adjust-disconnect.png)

If it shows "Error!", the old values are kept. A `-` instead of a value means that this measurement failed. The resistance between two holes has to be below 1.5 Ω and the capacitance at most 100 pF. Use a shorter wire with good contact and try again.

## 3. Save the values

After a successful adjustment the tester shows the new values. Write down Ri-, Ri+, C0 and R0 and press TEST. The tester then offers to save them:

![Menu screen: Save, with Socket marked by an asterisk, Leads and Back](images/lcd/adjust-save.png)

Hold TEST to select **Socket**. The tester loads these values when you turn it on with a brief press. **Leads** is for [test leads](#test-leads-and-clips).

If you don't save the new values, they are lost when the tester turns off. Until then you can still save them with **Save** in the **Adjustment** menu.

## 4. Check them

Turn the tester off and on again to see if it kept the values:

1. Select **Exit** in the menu. The tester shows "done!".
2. Hold TEST for about 0.3 seconds. The tester turns off.
3. Press TEST briefly to turn it on. Don't hold it, because then it can start without your saved values.
4. Open the menu and select **Adjustment** and then **Show Values**. Ri-, Ri+, C0 and R0 have to be the same as before.

The default values are 20.0 Ω, 22.0 Ω, 43 pF and 0.20 Ω. If the tester shows exactly these four, it doesn't use your adjustment. This is an example, yours are different:

![Text screen: Ri- 20.2 ohms, Ri+ 24.3 ohms, C0 40 picofarads, R0 0.20 ohms, Vref 1101 millivolts, Vcc 5011 millivolts with a star, AComp 0 millivolts](images/lcd/adjust-values.png)

| Value | Meaning |
| --- | --- |
| Ri-, Ri+ | Resistance of the chip's own outputs |
| C0 | Capacitance of the socket and its connections |
| R0 | Resistance of the socket and its connections |
| Vref | Voltage of the reference in the chip |
| Vcc | Supply voltage. The star means that the tester measured it with the more accurate reference on the board. |
| AComp | Offset of the chip's comparator |

Then measure a few parts with known values. The adjustment corrects small resistances and capacitances most.

## Test leads and clips

Some parts don't fit into the socket, for example because their leads are too thick. You can connect them with three test leads with clips, one each in holes 1, 2 and 3.

The test leads add their own resistance and capacitance. The adjustment of the socket doesn't include them, so small resistances, small capacitances and the ESR of capacitors read too high. The tester can keep a second adjustment for the test leads.

**Clips can also reach parts that are still in a circuit. Take the part out anyway and discharge capacitors**, as [for the socket](measure.md#before-you-connect-a-part). The test leads don't protect the tester.

### Adjust with the test leads

First adjust the tester without them and save that to **Socket**, as described above. If you measured the film capacitor before that, you don't have to do it again for the test leads. If you adjust the socket again later, repeat the adjustment with the test leads too, because **Leads** keeps the old values.

1. Turn the tester on with a brief press, so that it loads the adjustment of the socket.
2. Put the test leads into holes 1, 2 and 3 and close the lever. Use three of the same kind and length, because the tester subtracts the same values for every pair of holes. Keep them short, because the limits for resistance and capacitance above apply to them too.
3. Run **Adjustment** [as above](#2-run-adjustment), but with the clips: connect all three with each other for "Create Short Circuit!". For "Remove Short Circuit!", disconnect them from each other, so that they don't touch anything.
4. Press TEST when the tester shows the new values. In the list of **Save**, **Socket** is marked first, and selecting it overwrites the adjustment of the socket. Press TEST briefly to move the `*` to **Leads**, and then hold TEST to select it.

### Switch between socket and test leads

The tester **never starts with the adjustment of the test leads**. When you turn it on with a brief press, it loads **Socket**, also after it has turned itself off. To measure with the test leads:

1. Open the menu and select **Adjustment** and then **Load**.
2. Press TEST briefly to move the `*` to **Leads**. Then hold TEST to select it. The menu closes and the tester shows "done!". If it shows ["Checksum Error!"](#the-tester-shows-checksum-error) instead, the saved values are damaged.
3. Press TEST to measure.

**Show Values** in the **Adjustment** menu shows the values that are in use.

Before you use the socket without the test leads again, load **Socket**, or turn the tester off and on again with a brief press. With **Leads** it subtracts too much, so small values read too low, show 0 or are missing.

If you have never saved anything to **Leads**, it has the default values.

## The tester shows "Checksum Error!"

The saved values are damaged, so the tester doesn't use them. It doesn't keep the values from before either: **it now uses the default values**. Small resistances and capacitances are less accurate with them.

The message appears in two cases:

- **When you load Socket or Leads.** It stays until you press TEST. Then the main menu opens again. If you press nothing for 60 seconds, the tester turns off, [as in the menu](measure.md#turning-off), but not in continuous mode.
- **When you turn the tester on, if Socket is damaged.** After 2 seconds the tester continues with the default values.

Adjust the tester again and save the new values to the same place. They replace the damaged ones.

- **Socket:** start with [the film capacitor](#1-measure-the-capacitor), because the voltage offsets are reset too. Then [run Adjustment](#2-run-adjustment).
- **Leads:** adjust [with the test leads](#adjust-with-the-test-leads). Until then you can load **Socket** and measure in the socket.

---

The section about test leads is based on the firmware's source code and on sections 3.1.34 and 3.1.35 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. Saving to **Leads** and loading both adjustments were checked in the simulator. The adjustment hasn't been tried with real test leads.
