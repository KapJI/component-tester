---
icon: lucide/monitor
---

# Read the result

The title is the type of the part and the large number its main value. The diagram shows how the part is connected to the holes of the socket. Holes in use have their number in a dark box.

## Two leads

![Result screen: Capacitor, 12.11 microfarads, ESR 1.39 ohms, Leak 3.63 microamperes, between pins 1 and 3](images/lcd/capacitor.png)

This capacitor is between 1 and 3. Pin 2 is unused, so its number has no box.

The diagram doesn't show the polarity of an electrolytic capacitor. Read that from its case. [Capacitors](capacitors.md) explains the values and how to find a bad one.

![Result screen: Diode, Vf 668 millivolts, C 7 picofarads, the triangle of the diode points from pin 2 to pin 1](images/lcd/diode.png)

The triangle of the diode points in the direction in which it conducts. Here the anode is at 2 and the cathode, the side with the line, at 1.

| Part | Label | Meaning |
| --- | --- | --- |
| Capacitor | ESR | Resistance in series with the capacitor. It rises when electrolytic capacitors age |
| | Leak | Leakage current, calculated from how fast it discharges itself |
| Inductor | R | Resistance of the wire |
| Diode | Vf | Forward voltage, the voltage across the diode when it conducts |
| | Leak | Current in the reverse direction |
| | C | Capacitance |

[Resistors and coils](resistors.md) and [Diodes](diodes.md) explain their values and limits.

For a single diode, the tester also shows the forward voltage at a very small current if it's below 250 mV, such as "140mV at 10µA". This is usual for Schottky and germanium diodes.

## Three leads

![Result screen: BJT NPN, hFE e 214, Vbe 663 millivolts, Cbe 19 picofarads, collector at pin 1, base at pin 2, emitter at pin 3](images/lcd/npn.png)

The letters next to the symbol are the leads, and the boxes the holes that they are in. This transistor has its collector (C) at 1, its base (B) at 2 and its emitter (E) at 3.

![Result screen: MOSFET N-ch enh., Vth 3210 millivolts, Cgs 2100 picofarads, Rds 0.02 ohms, body diode from S to D with Vf 512 millivolts, drain at pin 2, gate at pin 1, source at pin 3](images/lcd/mosfet.png)

This MOSFET has its gate (G) at 1, its drain (D) at 2 and its source (S) at 3. The last line is the diode inside it, which conducts from source to drain.

| Part | Label | Meaning |
| --- | --- | --- |
| Transistor (BJT) | hFE | Current gain. The letter after it is the circuit used for the test, "e" for common emitter and "c" for common collector |
| | Vbe | Voltage between base and emitter |
| | Iceo | Leakage current from collector to emitter with the base open |
| | Cbe | Capacitance between base and emitter |
| | E, diode, C | It has a diode from emitter to collector |
| MOSFET, IGBT | Vth | Gate threshold voltage, at which it starts to conduct |
| | Cgs | Capacitance between gate and source, or gate and emitter of an IGBT |
| | Rds | Resistance between drain and source when it's switched on, only for a MOSFET |
| JFET | V_GS(off) | Gate voltage at which it stops conducting |
| | Idss | Current with the gate connected to the source |
| | D and S alike | The tester can't tell drain and source apart |
| Triac, SCR | V_GT | Gate voltage that triggers it |

These measurements use a small current and 5 V at most. A power MOSFET that needs 10 V at the gate therefore can't show the resistance from its data sheet. [Transistors](transistors.md) explains the values, their limits and unexpected results.

## Results with only text

Diodes that share a pin or are in series, some special transistors, and three resistors of similar size in a triangle are shown as lines of text without a large diagram. The numbers in the boxes are still the holes of the socket.

If one resistor in a triangle is much larger than the other two, such as 10 kΩ with two of 1 kΩ, the tester can't tell it from two resistors in series. It then shows the same screen as for a [potentiometer](resistors.md#potentiometers).
