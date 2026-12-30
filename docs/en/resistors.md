---
icon: circuit/resistor-coil
---

# Resistors and coils

The tester shows the resistance of a resistor or potentiometer. For a coil it shows the inductance and the resistance of the wire. That's enough to sort parts and to find broken ones. It's not a precision meter, and inductance is less accurate than resistance.

## Connect the part

1. **Disconnect the circuit from all power**, including batteries, and discharge its capacitors.
2. Take the part out of its circuit. Other parts connected to it change the reading.
3. Put the leads into holes with different numbers, for example 1 and 2. The direction doesn't matter. A [potentiometer](#potentiometers) needs all three.
4. Don't test sensitive parts with less than 40 Ω. They get a [short pulse](#how-it-measures) that can exceed 50 mA.
5. Press TEST briefly.

## Resistors

![Result screen: Resistor, 3833 ohms, with a resistor symbol between pins 1 and 2](images/lcd/resistor.png)

The tester can measure up to about 60 MΩ. 1 kΩ is 1,000 Ω, and 1 MΩ is 1,000 kΩ.

Compare the reading with the printed value and its tolerance. A 10 kΩ resistor with ± 5 % can have 9.5 to 10.5 kΩ. The tester adds its own error: on one LCR-T4, a resistor with 9.98 kΩ on a multimeter showed 10.05 kΩ. So use a multimeter if you need to check a tolerance of 1 %.

**Below 10 Ω** the display has steps of 0.01 Ω, but that doesn't mean the reading is that accurate. The contacts in the socket and the leads also have some resistance. [Adjustment](adjust.md) measures the resistance of the socket so that the tester can subtract it. Keep the leads clean, and use the same holes when you compare parts.

## Potentiometers

Put the three pins into holes 1, 2 and 3. The tester shows two resistors:

![Result screen: 2 Resistors, total 10.05 kiloohms. A bar goes from pin 1, with 3312 ohms, to pin 3, with 6740 ohms. A pointer on the bar shows pin 2 at 33 %](images/lcd/potentiometer.png)

The large number is the total resistance. The bar goes from one end of the potentiometer to the other, with the numbers of their holes. Above it is the resistance between each end and the wiper. The pointer shows the hole with the wiper, here 2, and its position from the left end in percent of the resistance.

The percentage only compares resistances. With a logarithmic potentiometer, which is common for volume controls, it can be quite different from how far the shaft is turned.

Turn the potentiometer a little and press TEST again: the pointer moves, and the total stays about the same. Don't turn it all the way to one end for this test.

### Turn it in continuous mode

To see the pointer move, turn the tester on in [continuous mode](measure.md#measure-many-parts): hold TEST for about 0.7 seconds, up to 2 seconds. Once it has found the potentiometer, it updates the readings, the percentage and the pointer about four times per second, and about twice per second at the ends.

- Start with the wiper away from both ends. At an end, the tester can mistake it for the pin of that end. It corrects this after you have turned it.
- Turn it slowly. The two readings are taken one after the other, so the total can change a little while you turn. If you turn it too fast, the screen keeps the last readings that fit together.
- Press TEST to measure from the start, press it twice for the menu, or hold it to turn the tester off.
- If the wiper loses contact, or you remove the potentiometer, the tester looks for a part again after about half a second. It can miss a shorter gap.

The tester stays on while it follows a potentiometer, so turn it off when you're done.

### Other parts with this screen

Two separate resistors that share a hole look the same, and so do [some triangles of three](results.md#results-with-only-text).

### Look for bad contact

To see whether the wiper has contact everywhere, put it into hole 1 and one of the other pins into hole 3. Start the [RCL Monitor](rcl-monitor.md) and turn the potentiometer slowly. The value should change without jumps or gaps. The monitor needs a moment for each reading, so it can miss a short one.

## Coils

![Result screen: Inductor, 331.2 microhenries, R 34.0 ohms, with a coil symbol between pins 1 and 2](images/lcd/inductor.png)

The large number is the inductance, and **R** is the resistance of the wire. 1 mH is 1,000 µH. How small an inductance the tester can recognise depends on this resistance:

| Resistance of the wire | Smallest inductance, roughly |
| --- | --- |
| Less than 40 Ω | 10 µH |
| From 40 Ω to just under 2 kΩ | 2 to 4 mH |
| 2 kΩ or more | Not measured |

A coil with less inductance is shown as a resistor.

Look at both values to judge a coil:

- **Inductance:** compare it with the same type of coil in this tester. A much lower value can come from a short circuit between turns. A small one may not be visible.
- **R:** compare it with the data sheet. A much higher value points to a bad connection. With a broken wire the tester shows "No component".

Measure each winding of a transformer on its own and leave the others open.

## Limits of the inductance

- **Below about 100 µH** the value is only a rough guide, because the tester measures time in steps of 0.125 µs. This makes steps of up to about 9 µH.
- **A high wire resistance** makes the inductance look lower than it is.
- **A core of ferrite or iron** changes the inductance with the current and frequency. The tester uses a short pulse of direct current, so the value can be different in a circuit or on another meter.

## Unexpected results

| The tester shows | Possible reason |
| --- | --- |
| No component | The part is open inside, has more than about 60 MΩ, or a lead has no contact. Very low resistances are sometimes missed too, so press TEST again |
| Resistor for a coil | The inductance is too low for its wire resistance, see [the table](#coils) |
| Inductor for a resistor | Wire-wound resistors are also small coils. With other resistors, press TEST again |
| Two resistors with the same number at both ends, such as 1, 2 and 1 | The readings in the two directions differ too much. Check the contacts and press TEST again. If it stays like that, it's probably not a simple resistor |
| About 0 Ω | A piece of wire, or a short circuit in the part or between its leads |
| [Too much for a small resistance](troubleshooting.md#small-resistances-or-capacitances-are-too-high) | The contacts in the socket, or the tester isn't adjusted |

## How it measures

**Resistance:** the tester connects the part in series with a resistor of its own and measures the voltages, in both directions. It uses 680 Ω up to about 20 kΩ and 470 kΩ above that. With 680 Ω, up to about 7 mA flows through the part. Below 10 Ω it measures again and averages 100 readings on each side of the part.

**Inductance:** the current through a coil rises slowly after the voltage is switched on. The tester measures how long it takes to reach about 1.5 mA and calculates the inductance from this time and the resistance. If that's too fast and the part has less than 40 Ω, it repeats this without its 680 Ω resistor and waits for about 50 mA. This also happens with resistors below 40 Ω.

About 50 mA is the threshold for ending the measurement. The current can rise further before the tester disconnects the pins. The pulse usually takes about 0.1 ms or less. If the current doesn't reach the threshold, the tester only stops after about 0.26 s. The pulse also briefly exceeds what the pins of the microcontroller are designed for.

To compare several parts, use the [RCL Monitor](rcl-monitor.md). It shows the values again and again.

---

This page is based on the firmware's source code and on sections 4.2 and 4.4 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The smallest inductances and the usual length of the pulse are calculated from the source code and not measured. The 10 kΩ reading was taken with an early build of ComponentTester+. The screens come from the simulator.
