---
icon: lucide/list-checks
---

# Check the tester

**Test** in the menu checks the tester itself: its reference voltage, the resistors it measures with and the three inputs. Run it if readings look wrong with good parts, after repairs, or after you connected a charged capacitor. It doesn't change your settings or calibration.

You need a good battery and a short piece of solid wire that connects holes 1, 2 and 3 with each other, as for the [adjustment](adjust.md#what-you-need).

## Run the test

1. Disconnect the programmer and take the part out of the socket.
2. Turn on the tester and wait for "No component". Press TEST twice quickly to open the menu. Tap TEST to move to **Test** and hold it to select.
3. When the tester shows "Create Short Circuit!", connect the three holes with the wire and close the lever. T1, T2 and T3 follow.
4. When it shows "Remove Short Circuit!", take the wire out and don't touch the socket. T5 and T6 follow, and then the menu is back.

The tester measures five times in each step, about once a second. Press TEST briefly to go on to the next step, or hold it to end the test. You can also cancel it with a button press while the tester waits for you to connect the wire. At T4, you must remove the wire to continue.

## Read the values

The tester doesn't say if a value is good. Compare the values with this table. They are all in millivolts (mV).

| Step | What it checks | Usual values |
| --- | --- | --- |
| T1 Vref | Reference voltage in the chip | 1000 to 1200 |
| T2 680Ω | The three 680 Ω resistors, in pairs | -10 to 10, and at most 5 apart |
| T3 470kΩ | The three 470 kΩ resistors, in pairs | -10 to 10, and at most 5 apart |
| T4 | You take the wire out, no values | |
| T5 Rh- | Each input, pulled to 0 V through 470 kΩ | 0 to 3 |
| T6 Rh+ | Each input, pulled to 5 V through 470 kΩ | At most 10 below or above Vcc in **Show Values** (**Adjustment** menu) |

T2 and T3 show a value for each pair of holes:

![Test screen: T2 680 ohms, 1-2 3 millivolts, 1-3 0 millivolts, 2-3 -2 millivolts](images/lcd/test-resistors.png)

T5 and T6 show one for each hole:

![Test screen: T6 Rh+, 1 5006 millivolts, 2 5005 millivolts, 3 5002 millivolts](images/lcd/test-inputs.png)

These are examples from the simulator. Small differences are normal, and other testers have other values. It helps to write yours down while the tester works well, so that you can compare them later.

## If a value is different

First repeat the test with another wire and a clean, empty socket.

| What you see | What it can mean |
| --- | --- |
| "Create Short Circuit!" stays although the wire is in | Bad contact. If it also stays with another wire, a 680 Ω resistor or an output of the chip may be damaged |
| "Remove Short Circuit!" stays although the wire is out | Two holes are still connected, for example by a piece of wire in the socket or solder on the board |
| T2 or T3 is wrong for two pairs | Look at the number that both pairs have. If 1-2 and 1-3 are wrong but 2-3 is good, check the resistor of hole 1 |
| T5 is too high or T6 too low | Current leaks at this hole. Clean the socket and the board, let them dry and test again. If it stays, the input of the chip may be damaged |
| T1 is outside the range | The chip or its supply may have a problem. Try a fresh battery first |

Don't rely on measurements until the values are good again. Good values don't prove that all readings are right, so also measure a few parts with known values.

---

This page is based on the source code of the firmware, the section "Self Test" of the [ComponentTester 1.57m README](https://github.com/KapJI/component-tester/blob/0a205359829fd0bc168152c38482dc045f0497da/Firmware/T4-Classic/README#L2324-L2354) and section 3.1.33 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The usual ranges are from the README. The limit of 5 mV between the pairs is in both.
