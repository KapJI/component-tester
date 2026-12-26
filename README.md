<!--
SPDX-License-Identifier: EUPL-1.2
Modified by Ruslan Sayfutdinov, 2026-12-26
-->

# ComponentTester+ — LCR-T4 Firmware

ComponentTester+ is firmware for the yellow, one-button **LCR-T4 component tester**.
Press TEST once to identify a part. The screen shows the reading and a diagram
of the numbered socket connections, then holds the result for 60 seconds.
Tap TEST to measure again. While probing, it shows the battery voltage and a
rough charge level. The RCL monitor in the menu measures one resistor,
inductor or capacitor continuously.

[Build the firmware](Firmware/T4-Classic/README.md#build) ·
[Check the LCD wiring](Firmware/T4-Classic/README.md#board-and-calibration) ·
[Run the simulator](Firmware/T4-Classic/README.md#simulate-the-lcd)

## Who is this fork for?

- **LCR-T4 owners** who prefer the original tester's diagrams and want to
  read each result at their own pace. To measure one part after another
  without pressing TEST, hold it for about 0.7 seconds at startup.
- **People sorting parts or repairing boards** who need to see which way a
  diode conducts or which transistor lead is the base, collector or emitter.
  The diagrams label the socket pins directly.
- **Firmware developers** who want to change the [screen layouts](Firmware/T4-Classic/T4.inc)
  and check them on a simulated 128 × 64 display before programming the chip.

This fork keeps Markus Reschke's ComponentTester 1.57m measurement routines.
The changes focus on how you start a measurement and read the result.
They don't increase measurement accuracy.

## LCD screenshots

These screens come from the compiled firmware running in an AVR simulator
with example readings. The first two show startup and probing. In the
capacitor example, the diagram connects pins 1 and 3. Pin 2 is unused, so
its number has no box.

<img src="Firmware/T4-Classic/preview.png" width="542" alt="Simulated LCR-T4 screens for startup, probing, a resistor, capacitor, Schottky diode, inductor, NPN transistor, MOSFET, JFET, triac, two diodes and the RCL monitor">

## Before you flash

The build targets an **ATmega328P at 8 MHz** with an **ST7565R LCD and data
on PD3**. Boards sold as LCR-T4 can use different LCD wiring. Check the
[pin map](Firmware/T4-Classic/README.md#board-and-calibration) against your
board before programming it.

Some newer LCR-T4 boards have an APT32F172K8T6, sometimes with a fake Atmel
marking, or an LGT8F328. This firmware doesn't support them. Read the chip
signature before erasing. An ATmega328P reports `1E 95 0F`. Other boards have
the LCD data line on PD1 and need the other T4 pin assignment from the
[Clones notes](Firmware/T4-Classic/Clones).

Back up and verify your EEPROM before erasing the chip. Erasing can clear
saved calibration, and a read-protected factory image may be impossible to
recover. The generated EEPROM file contains default settings. The RCL monitor
changed the EEPROM layout, so an older backup has to be
[converted](Firmware/T4-Classic/README.md#move-the-calibration-to-the-rcl-monitor-layout)
before you restore it.

## License

The [ComponentTester+ firmware](Firmware/T4-Classic/) is licensed under the
[European Union Public Licence v1.2 (EUPL-1.2)](LICENSE). Other projects
and archives in this warehouse retain their own licensing terms.

**Modified on 26 December 2026.** This fork of Markus Reschke's ComponentTester
1.57m adds graphical startup, probing and result screens and an LCD simulator,
enables the RCL monitor and auto-hold by default and sets the shutdown timeout
to 60 seconds.

## Upstream resources

This repository is a fork of [Transistortester Warehouse](https://github.com/madires/Transistortester-Warehouse).
The [ComponentTester+ source](Firmware/T4-Classic/) is based on the
[original 1.57m archive](Firmware/m-firmware/ComponentTester-1.57m.tgz).
See the [1.57m manual](Documentation/English/ctester-1.57m.pdf) for measurement
methods, adjustment and menu options.

The warehouse's [firmware packages](Firmware/), [documentation](Documentation/),
[hardware designs](Hardware/) and [software](Software/) are still available.
For the wider project, see the [AVR Transistortester project page](https://www.mikrocontroller.net/articles/AVR_Transistortester)
and [main source repository](https://github.com/kubi48/TransistorTester-source).
