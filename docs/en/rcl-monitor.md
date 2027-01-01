---
icon: lucide/refresh-cw
---

# RCL Monitor

The RCL Monitor measures one resistor, inductor or capacitor again and again and shows the value each time. Use it to compare parts, to watch a value while you warm a part up, or to turn a potentiometer to a value.

![RCL Monitor screen: 470.0 nanofarads, ESR 0.37 ohms, a capacitor between pins 1 and 3](images/lcd/monitor.png)

1. Put the part into holes **1** and **3**. The monitor doesn't use 2. Discharge capacitors first.
2. When the tester shows a result, press TEST twice quickly to open the menu.
3. Press TEST briefly to move to **RCL Monitor** and then hold it for about 0.3 seconds.
4. Swap the parts as often as you like. Without a part it shows "-".
5. Press TEST twice quickly to go back to the menu. If nothing happens, try again, because the tester only looks at the button between two measurements.

It shows the resistance of a resistor, the inductance and resistance (R) of an inductor, or the capacitance of a capacitor. For capacitors of 10 nF or more, the tester also displays ESR if the measurement succeeds.

**The tester doesn't turn itself off while the monitor runs**, unless the battery is low. To turn it off, go back to the menu, select **Exit** and hold TEST when it shows "done!".

If the tester can't discharge the part, the monitor shows "Remove part" with the pin and its voltage. Take the part out and discharge it before you connect it again. The monitor keeps running. See [Remove part in Troubleshooting](troubleshooting.md#remove-part).
