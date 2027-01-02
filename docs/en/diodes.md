---
icon: circuit/diode
---

# Diodes

The tester shows which way round a diode is, its forward voltage, its leakage and its capacitance. That's enough to tell the usual types apart and to find a broken one. It uses 5 V at most, so it can't check the rated voltage or current.

## Connect the diode

1. **Disconnect the circuit from all power**, including batteries, and discharge its capacitors.
2. Disconnect the diode from its circuit, because other parts connected to it change the reading. For a diode with two leads, it's enough to disconnect one of them. Take a bridge rectifier or a case with several diodes out of the circuit completely.
3. Put the leads into holes with different numbers, for example 1 and 2. The direction doesn't matter.
4. Press TEST briefly. An LED can flash during the test.

## What you see

![Result screen: Diode, Vf 668 millivolts, C 7 picofarads, the triangle of the diode points from pin 2 to pin 1](images/lcd/diode.png)

The triangle points in the direction in which the diode conducts. The line is the cathode, which most diodes have marked with a ring. Here the anode is at 2 and the cathode at 1. The longer lead of a new LED is usually the anode.

| Value | Meaning |
| --- | --- |
| Large number, **Vf** | Forward voltage at about 3 to 6 mA |
| Voltage at 10 µA | Forward voltage at a very small current. It's only shown if it's below 250 mV |
| Leak | Current in the reverse direction with up to 5 V. It's only shown from 10 nA |
| C | Capacitance with a reverse voltage of up to about 1 V. Below about 5 pF it isn't reliable and can be 0 pF |

A multimeter often tests diodes with only about 1 mA, so it shows a slightly lower forward voltage. For a data sheet, compare the voltage at the same current.

## Which type is it?

The forward voltage shows what kind of diode it probably is. These are rough values, and they overlap:

| Vf | Usual type |
| --- | --- |
| 0.15 to 0.45 V | Schottky diode, or a germanium diode |
| 0.55 to 0.8 V | Silicon diode, such as 1N4148 or 1N4007 |
| 1 to 1.4 V | Infrared LED, or two silicon diodes in series |
| 1.6 to 2.3 V | Red, orange, yellow or older green LED |
| 2.6 to 3.4 V | Blue, white or newer green LED |

A Schottky or germanium diode also has a low voltage at 10 µA and usually some leakage:

![Result screen: Diode, Vf 302 millivolts, 140 millivolts at 10 microamperes, Leak 51 nanoamperes, C 7 picofarads, the triangle of the diode points from pin 2 to pin 1](images/lcd/diode-schottky.png)

### Zener diodes

If the Zener voltage is below about 4 V at the tester's small current, the tester finds a diode in both directions:

![Result screen: 2 Diodes. The first one points from pin 1 to pin 2 with 788 millivolts, the second one from pin 2 to pin 1 with 3390 millivolts](images/lcd/diode-zener.png)

The lower voltage, here 788 mV, is the forward voltage. The higher one, here 3390 mV, is the Zener voltage at about 2 mA. It can be lower than the printed value, because that's often for 5 mA. So a Zener diode marked with a little more than 4 V can also look like two diodes.

**A Zener diode for a higher voltage looks like an ordinary silicon diode.** The tester can't measure its Zener voltage. One for about 4 to 5 V can also show a high **Leak**.

Two antiparallel LEDs, which are connected in parallel but in opposite directions, have the same kind of screen. Some two-colour LEDs with two leads are made like that. Then both voltages are those of LEDs. For two antiparallel diodes the tester doesn't show **Leak** and **C**.

### Current limiting diodes

A current limiting diode (CLD) keeps the current almost constant when the voltage changes. The tester has no separate type for it and can show it as an ordinary diode with the anode and cathode swapped. The line on the screen then marks the anode, while the ring on the diode marks the cathode. This is not a fault.

In this case, **Leak** shows the limited current. The tester measures it with up to 5 V. Data sheets often specify it at a higher voltage, such as 25 V, so the reading can be lower. The tester also usually shows a very low voltage at 10 µA, and 0 pF for **C** because it can't measure the capacitance.

Even a good diode can give a different result, such as "2 Diodes" or "No component". This is more likely if it limits the current to more than about 1.4 mA. The line on the screen can also be on the side of the ring. In that case, **Leak** isn't the limited current and can be much higher.

## Is the diode still good?

- **Direction and forward voltage:** for an ordinary single diode, the tester should find one diode, with the line on the side of the ring and a voltage that fits its type.
- **Leak:** a small silicon diode normally shows none. If it does, compare it with a new one of the same type. Several µA can be normal for germanium diodes and large Schottky diodes. The leakage rises when a diode gets warm, for example from your fingers.
- **Short circuit:** the tester shows a resistor with a few ohms or less.
- **Open:** the tester shows "No component". Check first that the leads have contact.

A diode can look good here and still fail at a higher voltage or current.

## Two or more diodes in one case

Put three leads into holes 1, 2 and 3. Two diodes that share a lead, or that are in series, are shown as text. The first line has the numbers of the holes with the diodes between them. Below it are the forward voltages and the capacitances of both in the same order.

**A bridge rectifier** has four leads, so test it in parts:

| Leads in the socket | Expected result |
| --- | --- |
| Plus (+) and both AC leads (~) | Two diodes that point to plus |
| Minus (−) and both AC leads (~) | Two diodes that point away from minus |
| Plus and minus | One diode with about 1.1 to 1.5 V, which points from minus to plus |

Its leads are often too thick for the socket. Don't force them in, use [test clips](adjust.md#test-leads-and-clips) or short wires.

## Unexpected results

| The tester shows | Possible reason |
| --- | --- |
| No component | The diode is open inside, or a lead has no contact |
| No component, or a capacitor with some pF | The diode needs more than about 4 V, such as an LED with several chips in series or a diode for high voltage |
| A resistor | A short circuit, a very leaky diode, or another part that's still connected |
| 2 Diodes for one diode | A [Zener diode](#zener-diodes) for a low voltage |
| A diode with the anode and cathode swapped | A [current limiting diode](#current-limiting-diodes) |
| Two diodes with "NPN?" or "PNP?" and a resistor | A transistor with a built-in diode and a small resistor between base and emitter |
| Diodes for a [transistor or MOSFET](transistors.md#unexpected-results) | It may be broken, or it needs a higher voltage or current than the tester has |
| A diode for a capacitor | An electrolytic capacitor [that leaks a lot](troubleshooting.md#a-capacitor-is-shown-as-a-diode) |

## How it measures

**Forward voltage:** the tester puts 5 V across the diode and a resistor of its own in series, and measures the voltage across the diode. It does this with 680 Ω and with 470 kΩ. With 680 Ω, the current is about 6 mA for a silicon diode and about 3 mA for a blue LED. With 470 kΩ, it's about 10 µA. The tester only looks for a diode if about 1.4 mA or more flow through the part and the 680 Ω. That leaves about 4 V for the diode, so it doesn't find one that needs more. The diode must also have more than 0.15 V at the larger current and not behave like a resistor or capacitor.

**Leakage:** the tester applies 5 V in the reverse direction through the same resistors and calculates the current from the voltage across them. If more than about 2 mA flows, it measures again without a resistor of its own.

**Capacitance:** it charges the diode in the reverse direction through 470 kΩ and measures the time until it reaches about 1.1 V. The capacitance of a diode gets smaller at a higher reverse voltage, so it can be lower in a circuit.

---

This page is based on the firmware's source code and on sections 4.7 and 4.8 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The currents are calculated from the source code. The voltages of the types are rough general values and weren't measured with this tester. The screens come from the simulator.
