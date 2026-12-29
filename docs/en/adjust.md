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

The pictures and names on this page are from the English firmware. These are the ones in the Russian firmware:

| English | Russian |
| --- | --- |
| Adjustment | Корректировка |
| Create Short Circuit! | Замкните контакты 1-2-3! |
| Remove Short Circuit! | Разомкните контакты 1-2-3! |
| Error! | Ошибка! |
| Save | Сохранить |
| Show Values | Данные |
| Exit | Выход |
| done! | Готово! |

## 1. Measure the capacitor

[Measure](measure.md) the film capacitor three times and then **take it out**, because the adjustment can fail with a part connected. This sets the voltage offsets, so the first readings may be slightly off.

## 2. Run Adjustment

1. Press TEST twice, quickly, to open the menu. Tap TEST to move to **Adjustment** and hold it to select.
2. Wait until the tester shows "Create Short Circuit!". Then connect holes 1, 2 and 3 with the wire and close the lever.

    ![Text screen: Create Short Circuit!](images/lcd/adjust-connect.png)

3. Don't press TEST while it measures, because skipped readings make the adjustment fail.
4. When it shows "Remove Short Circuit!", take the wire out. Don't touch the socket until the tester has finished.

    ![Text screen: Remove Short Circuit!](images/lcd/adjust-disconnect.png)

If it shows "Error!", the old values are kept. The resistance between two holes has to be below 1.5 Ω and the capacitance at most 100 pF. Use a shorter wire with good contact and try again.

## 3. Save the values

Select **Save** in the menu and then **#1**. The tester loads this profile each time it starts. If you don't save, the new values are lost when it turns off.

Then select **Show Values** and write down Ri-, Ri+, C0 and R0.

## 4. Check them

Turn the tester off and on again to see if it kept the values:

1. Select **Exit** in the menu. The tester shows "done!".
2. Hold TEST for about 0.3 seconds. The tester turns off.
3. Press TEST briefly to turn it on. Don't hold it, because then it can start without your saved values.
4. Open the menu and select **Show Values**. Ri-, Ri+, C0 and R0 have to be the same as before.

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
