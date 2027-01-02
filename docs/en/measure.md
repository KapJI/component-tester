---
icon: lucide/gauge
---

# Measure a part

## Before you connect a part

- **Take the part out of its circuit.** Other parts around it change the reading, and voltage from the circuit can destroy the tester.
- **Discharge capacitors**, also small ones. A charged capacitor can destroy the tester. Use a resistor for this and not a screwdriver, and check with a multimeter that no voltage is left.
- **Never connect a battery or another voltage source** to the socket.
- **Check [which parts the tester recognises](parts.md).**

## Your first reading

Use a resistor with a known value, for example 10 kΩ. The numbers of the holes are printed on the board above the socket. From left to right they are 1, 2, 3 and then four times 1.

1. Open the socket with its lever.
2. Put one lead into a hole marked **1** and the other one into a hole marked **2**. Holes with the same number are connected with each other, so both leads in holes marked 1 won't work.
3. Close the lever. Don't touch the leads, because your fingers conduct a little too.
4. Press **TEST** briefly.

The tester shows its name and then "Probing..." with the battery voltage.

![Probing screen: an hourglass, below it a battery symbol with four bars and 9.0V](images/lcd/probing.png)

If it shows "Capacitance...", it's looking for a capacitor, which takes longer for large ones. After a few seconds you see the result. The value should be close to the one on the resistor and within its tolerance, such as 9.5 to 10.5 kΩ for 10 kΩ ± 5 %. This example is another resistor:

![Result screen: Resistor, 3833 ohms, with a resistor symbol between pins 1 and 2](images/lcd/resistor.png)

You can use any two of the three numbers and either direction. Parts with three leads need all three numbers in any order, because the tester finds out which lead is which.

If a part doesn't fit into the socket, use [test leads with clips](adjust.md#test-leads-and-clips).

If it shows "No component", check that the leads have contact and are in holes with different numbers. To try again, press TEST. More about this in [Troubleshooting](troubleshooting.md#no-component).

## The TEST button

What it does depends on what the tester is doing.

| When | Press | What happens |
| --- | --- | --- |
| Off | Briefly | Turns on, measures once and holds the result |
| Off | Hold for about 0.7 seconds, up to 2 seconds | Turns on in [continuous mode](#measure-many-parts) |
| Off | Hold for more than 2 seconds | The same, but [without your saved calibration](troubleshooting.md#the-values-are-suddenly-different) |
| Result | Briefly | Measures again |
| Result | Twice, quickly | Opens the menu |
| Result | Hold for about 0.3 seconds | Turns off |
| Menu | Briefly | Goes to the next item |
| Menu | Hold for about 0.3 seconds | Selects the item marked with `*` |

## Turning off

The result stays on the screen for 60 seconds. Then the tester shows "Bye!" and turns itself off. It does the same if the menu is open and you don't press anything for 60 seconds.

This doesn't apply to [continuous mode](#measure-many-parts). There the open menu stays on until you leave it or the battery is low.

## Measure many parts

In continuous mode the tester measures again about 3 seconds after each result, so you only have to swap the parts. If it finds nothing, it shows "Auto retry" instead of "Press TEST". After finding nothing five times in a row, it shows "Press TEST" and turns itself off about 3 seconds later, but not while the menu is open. This mode is only for one session. The next time, a brief press measures once again.

With a potentiometer, the screen [follows the wiper](resistors.md#turn-it-in-continuous-mode) while you turn it. The next measurement starts when you remove the potentiometer.

## The menu

![Menu screen: Select, with PWM marked by an asterisk, RCL Monitor, IR detector, Opto Coupler, Test, Adjustment and Contrast](images/lcd/menu.png)

**Exit** is below the end of the screen. This is what the items do:

- **RCL Monitor** measures one part [again and again](rcl-monitor.md).
- **PWM**, **IR detector** and **Opto Coupler** are [other tools](tools.md) for signals, remote controls and optocouplers.
- **Test** [checks the tester itself](self-test.md).
- **Adjustment** measures the tester's own resistance and capacitance, to [correct the readings](adjust.md). You also save, load and check these values there.
- **Contrast** makes the display darker or paler. Saving the contrast also saves the calibration, so first read [how to change it without losing your calibration](troubleshooting.md#the-display-is-too-pale-or-too-dark). A brief press raises the number, holding TEST lowers it, and two quick presses return to the menu.
- **Exit** closes the menu and shows "done!". Press TEST to measure again.

## Battery

The probing screen shows the battery voltage, and "weak" if it's below 7.4 V. Below 6.4 V the tester shows "Battery low" and turns off.

The battery symbol has up to five bars, one at 6.7 V and one more for each 0.6 V, up to 9.1 V. This is a rough estimate for a 9 V alkaline battery. NiMH batteries have a lower voltage and show fewer bars.
