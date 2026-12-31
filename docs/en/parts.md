---
icon: lucide/search-check
---

# What you can test

The tester identifies a part by how it behaves, not by its marking. It applies up to 5 V to each pair of the holes 1, 2 and 3, in both directions, and measures the voltages. This is how it recognises a part:

| Part | What the tester looks for |
| --- | --- |
| [Resistor or potentiometer](resistors.md) | The same resistance in both directions |
| [Coil](resistors.md#coils) | Like a resistor, but the current rises slowly |
| [Capacitor](capacitors.md) | It stores a charge |
| [Diode or LED](diodes.md) | It conducts in one direction |
| [Transistor](transistors.md) | One lead controls the current between the other two |
| [Thyristor or triac](transistors.md#thyristors-and-triacs) | The gate switches it on, and it stays on while current flows |

The linked pages have the ranges and explain the results. The firmware also checks for unijunction transistors (UJT) and programmable ones (PUT), but this guide doesn't describe them.

## What it can't test

The tester uses 5 V at most and, in most tests, no more than about 7 mA. If a good part needs more, the tester doesn't find it or takes it for another part:

- **DIACs** aren't recognised.
- **Many larger thyristors and triacs** [aren't recognised](transistors.md#thyristors-and-triacs) either.
- **MOSFETs and IGBTs** that need more than 5 V at the gate often [look like a diode](transistors.md#unexpected-results).
- **Zener diodes** for more than about 4 V [look like an ordinary diode](diodes.md#zener-diodes). The tester can't measure their Zener voltage.
- **Some LEDs** with several chips in series aren't found or [look like a small capacitor](diodes.md#unexpected-results).

The tester also doesn't recognise crystals, integrated circuits and capacitors for memory backup (supercapacitors). It can show a supercapacitor as [one or two diodes](capacitors.md#unexpected-results).

It has only three pins. Test parts with more leads in steps, for example a [bridge rectifier](diodes.md#two-or-more-diodes-in-one-case), or a [transformer](resistors.md#coils) one winding at a time. For [optocouplers](tools.md#optocoupler) there's a tool in the menu.

The tester can't check the rated voltage or current of a part.

**Never connect a battery, another voltage source or a charged capacitor to the socket.** It can destroy the tester.

## What "No component" means

The tester found no part that it recognises. The part isn't always broken. Possible reasons:

- **No contact**, or the leads are in holes with the same number.
- **The part is open inside**, such as a coil with a broken wire.
- **The value is out of range**, such as a capacitor below about 5 pF or a resistor above about 60 MΩ.
- **The tester can't test this part**, see [above](#what-it-cant-test).

First check the contact and press TEST again. Then test a good part of the same type and value. If the tester recognises it but not yours, yours is probably broken. If it recognises neither, it probably can't test a part like this. [Troubleshooting](troubleshooting.md#no-component) has more about this.

---

This page is based on the firmware's source code and on section 4.8 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The note about DIACs is from the manual.
