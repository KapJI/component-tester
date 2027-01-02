---
icon: circuit/transistor
---

# Transistors

The tester finds out what kind of transistor it is, which lead is which, and its most important values. It also knows thyristors and triacs. It measures transistors with up to 5 V and about 7 mA, so it can't check the rated voltage or current, and some power transistors need more than that to switch on. A transistor with a short circuit looks like a small resistance, so it can also get a [short pulse of more than 50 mA](resistors.md#how-it-measures).

## Connect the transistor

1. **Disconnect the circuit from all power**, including batteries, and discharge its capacitors.
2. Take the transistor out of its circuit. Other parts connected to it change the result.
3. Ground yourself before handling a MOSFET or IGBT, for example by touching an earthed metal part. Static electricity can destroy its gate.
4. Put the three leads into holes 1, 2 and 3, in any order.
5. Press TEST briefly.

## Bipolar transistors

![Result screen: BJT NPN, hFE e 214, Vbe 663 millivolts, Cbe 19 picofarads, collector at pin 1, base at pin 2, emitter at pin 3](images/lcd/npn.png)

The title shows NPN or PNP. The letters are the leads: base (B), collector (C) and emitter (E). The boxes next to them are the holes of the socket.

| Value | Meaning |
| --- | --- |
| Large number, **hFE** | Current gain, how many times the collector current is larger than the base current. The letter is the [circuit used for the test](#how-it-measures) |
| Vbe | Voltage between base and emitter |
| Iceo | Leakage current from collector to emitter with the base open. It's only shown from 10 nA |
| Cbe | Capacitance between base and emitter |
| Diode between E and C | The transistor has a built-in diode |
| Diode between B and C | A Schottky diode that makes the transistor switch faster |

The gain depends on the current. The tester measures small transistors at a few mA, so compare the value with the data sheet at a similar current. A power transistor can have a very different gain at 1 A.

**Vbe** can help identify the transistor type. These are rough values:

| Vbe | Usual type |
| --- | --- |
| 0.1 to 0.4 V | Germanium transistor. An **Iceo** of several µA to some hundred µA is normal for it |
| 0.55 to 0.8 V | Silicon transistor |
| 1.1 to 1.5 V | Darlington transistor, which is two transistors in one case. It often has an hFE of more than 1000 |

## MOSFETs and IGBTs

![Result screen: MOSFET N-ch enh., Vth 3210 millivolts, Cgs 2100 picofarads, Rds 0.02 ohms, body diode from S to D with Vf 512 millivolts, drain at pin 2, gate at pin 1, source at pin 3](images/lcd/mosfet.png)

"N-ch" or "P-ch" is the channel. "enh." means that the MOSFET is off without a gate voltage, like most of them. "dep." means that it conducts without one. The leads are gate (G), drain (D) and source (S). An IGBT has a collector (C) and an emitter (E) instead of drain and source.

| Value | Meaning |
| --- | --- |
| Large number, **Vth** | Gate voltage at which the transistor starts to conduct. It's negative for a P-channel MOSFET |
| Cgs | Capacitance between gate and source, or gate and emitter of an IGBT |
| Rds | Resistance between drain and source when the gate is at about +5 V (N-channel) or −5 V (P-channel) relative to the source. Only for a MOSFET |
| Diode and Vf | The diode inside the transistor and its forward voltage |

**Vth isn't the voltage to use in a circuit.** The MOSFET only starts to conduct there. To switch on fully, it needs a higher voltage, or a more negative one for a P-channel MOSFET. Data sheets often give Vth at less than 1 mA, so the tester can show a value slightly further from zero.

**Rds is only a rough value.** The tester can only tell steps of about 0.15 Ω apart, and many power MOSFETs have much less. If the result is zero, it isn't shown. A MOSFET made for 10 V at the gate can also show more than its data sheet.

## JFETs

![Result screen: JFET N-ch, V_GS(off) minus 1840 millivolts, Idss 5120 microamperes, D and S alike, gate at pin 1, drain at pin 2, source at pin 3](images/lcd/jfet.png)

A JFET conducts without a gate voltage. **V_GS(off)** is the gate voltage at which it stops conducting, and **Idss** the current with the gate connected to the source.

The tester has a 680 Ω resistor in series, so it can't show more than about 7 mA. For a JFET with an Idss of several mA, the value can be lower than in the data sheet.

"D and S alike" means that drain and source behave the same, so the tester can't tell them apart. Look up which is which in the data sheet. For many JFETs it makes no difference.

A MOSFET that conducts without a gate voltage has the same two values.

## Thyristors and triacs

![Result screen: Triac, V_GT 865 millivolts, gate at pin 1, main terminal 2 at pin 2, main terminal 1 at pin 3](images/lcd/triac.png)

"SCR" is a thyristor, with anode (A), cathode (C) and gate (G). The main terminals of a triac are marked "I" for MT1 and "II" for MT2. **V_GT** is the gate voltage that triggers the part.

The tester only finds parts that about 6 mA can trigger and keep conducting. Many larger thyristors and triacs need more, so they aren't recognised even if they're good. For some triacs G and MT1 can be swapped on the screen. The tester tries both ways, but the current that a gate needs depends on its direction, so a triac may only react with the two leads swapped. Compare the leads with the data sheet.

## Is the transistor still good?

- **Type and leads:** both should match the data sheet.
- **hFE:** compare it with the data sheet or with a new transistor of the same type. Even good transistors of one type can differ by a factor of two or more.
- **Iceo:** a small silicon transistor normally shows none. The leakage rises when the transistor gets warm, for example from your fingers.
- **Fault only when warm:** if the circuit fails only after it warms up, test the transistor at room temperature first. Look up its maximum junction temperature in the data sheet, often 150 °C, and stay well below it. Warm the transistor gently outside the tester, for example with warm air. Hold the hot transistor with tweezers and test it again before it cools down. The hFE and Iceo of a good bipolar transistor also change with temperature. Test a known-good transistor of the same type in the same way, at room temperature and at about the same higher temperature, and compare the changes. If only the suspect transistor repeatedly shows an unusual change, it may be faulty.
- **Short circuit:** the tester shows a resistor with a few ohms or less between two leads. This is a common fault of power MOSFETs.
- **Open:** the tester shows only one or two diodes, or "No component". Check first that the leads have contact.

A transistor can look good here and still fail at a higher voltage or current.

## Unexpected results

| The tester shows | Possible reason |
| --- | --- |
| A diode for a MOSFET or IGBT | It needs more than 5 V between gate and source or emitter to switch on, so the tester only finds the diode inside it. It can also be broken |
| A capacitor with some nF for an IGBT | It needs more than 5 V between gate and emitter and has no diode inside |
| An IGBT for a MOSFET | The MOSFET doesn't switch on fully with 5 V between gate and source |
| A resistor between B and E, as text | The transistor has this resistor inside. Then hFE, Vbe and Cbe are wrong |
| Two diodes with "NPN?" or "PNP?" and a resistor | A transistor with a built-in diode and a small resistor between base and emitter |
| "NPN+" or "PNP+", as text | A built-in diode on the same chip forms a second transistor. It can also be a triac that needs more current |
| A resistor for a thyristor or triac | It needs more current than the tester has, or it has a short circuit |
| An hFE that is much too low | It's a power transistor that needs more current, or the transistor is damaged |
| An Iceo that changes a lot | A Darlington transistor that picks up interference |

## How it measures

**hFE:** the tester uses two circuits and shows the higher gain. In the common emitter circuit, marked with **e**, the base current is about 9 µA through 470 kΩ, and the tester measures the current of the collector through 680 Ω. In the common collector circuit, marked with **c**, it uses 680 Ω at the emitter and, at first, also at the base. If the base current is very small, it measures again with 470 kΩ at the base and keeps the higher gain. The tester also swaps the collector and emitter connections and selects the configuration with the higher gain.

**Vbe:** it takes the forward voltage of the diode between base and emitter at about 6 mA. For an hFE from 100, it calculates the voltage at a smaller current from the values at 6 mA and 10 µA, because such transistors need less base current. Darlington transistors with resistors inside are an exception: if the voltage is above 1 V at 6 mA, but below 0.7 V at 10 µA, it shows the value at 6 mA.

**Iceo:** it applies 5 V to collector and emitter with the base open and measures the current.

**Vth:** it charges the gate slowly through 470 kΩ and reads its voltage when a few mA flow through the transistor. It shows the average of ten measurements.

**Rds:** it switches the MOSFET on with about +5 V (N-channel) or −5 V (P-channel) at the gate relative to the source, measures the voltage across it at about 7 mA, calculates the resistance from it and subtracts the resistance of the leads. If the voltage is 0.25 V or more, it takes the part for an IGBT.

**V_GS(off):** a 470 kΩ resistor at the source lets only a few µA flow. The voltage between gate and source is then almost the one that switches the transistor off.

---

This page is based on the firmware's source code and on sections 4.7 and 4.8 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The currents are calculated from the source code. The values of Vbe for the types are rough general values and weren't measured with this tester. The screens come from the simulator.
