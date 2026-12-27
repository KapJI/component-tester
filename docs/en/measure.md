# Measure a part

## Before you connect a part

- **Take the part out of its circuit.** Other parts around it change the reading, and voltage from the circuit can destroy the tester.
- **Discharge capacitors**, also small ones. A charged capacitor can destroy the tester. Use a resistor for this and not a screwdriver, and check with a multimeter that no voltage is left.
- **Never connect a battery or another voltage source** to the socket.

## Your first reading

Use a resistor with a known value, for example 10 kΩ. The numbers of the holes are printed on the board above the socket. From left to right they are 1, 2, 3 and then four times 1:

![Socket with its lever at the bottom left. The holes of the upper row are labelled 1, 2, 3, 1, 1, 1, 1](images/socket.jpg)

*Photo: [Sebastian van de Meer](https://github.com/Kernel-Error/t4plus-v2-firmware-update), [MIT License](https://github.com/KapJI/component-tester/blob/master/docs/LICENSES/MIT.txt), cropped and labelled.*

1. Open the socket with its lever.
2. Put one lead into a hole marked **1** and the other one into a hole marked **2**. Holes with the same number are connected with each other, so both leads in holes marked 1 won't work.
3. Close the lever. Don't touch the leads, because your fingers conduct a little too.
4. Press **TEST** briefly.

The tester shows its name and then "Probing..." with the battery voltage.

![Probing screen: a battery symbol with four bars, 9.00V ok, and the numbers 1, 2 and 3](images/probing.png)

If it shows "Capacitor test", it's looking for a capacitor, which takes longer for large ones. After a few seconds you see the result. The value should be close to the one on the resistor and within its tolerance, such as 9.5 to 10.5 kΩ for 10 kΩ ± 5 %. This example is another resistor:

![Result screen: Resistor, 3833 ohms, with a resistor symbol between pins 1 and 2](images/resistor.png)

You can use any two of the three numbers and either direction. Parts with three leads need all three numbers in any order, because the tester finds out which lead is which.

If it shows "No component", check that the leads have contact and are in holes with different numbers. More about this in [Troubleshooting](troubleshooting.md#no-component).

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

In continuous mode the tester measures again about 3 seconds after each result, so you only have to swap the parts. It turns itself off after finding nothing five times in a row, but not while the menu is open. This mode is only for one session. The next time, a brief press measures once again.

## The menu

![Menu screen: Select, with PWM marked by an asterisk, RCL Monitor, IR detector, Opto Coupler, Test, Adjustment and Contrast](images/menu.png)

The list continues below the screen with Save, Load, Show Values and Exit. These items are useful to start with:

- **RCL Monitor** measures one part [again and again](rcl-monitor.md).
- **Adjustment** measures the tester's own resistance and capacitance, to [correct the readings](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#adjust-the-tester). Use **Save** afterwards to keep the values.
- **Show Values** shows the values that are in use.
- **Contrast** changes the contrast of the display.
- **Exit** closes the menu and shows "done!". Press TEST to measure again.

## Battery

The probing screen shows the battery voltage with "ok" or, below 7.4 V, "weak". Below 6.4 V it shows "low" and turns off.

The battery symbol has up to five bars, one at 6.7 V and one more for each 0.6 V, up to 9.1 V. This is a rough estimate for a 9 V alkaline battery. NiMH batteries have a lower voltage and show fewer bars.
