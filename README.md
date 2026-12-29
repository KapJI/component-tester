<!--
SPDX-License-Identifier: EUPL-1.2
Modified by Ruslan Sayfutdinov since 2026-12-25
-->

# ComponentTester+

English · [Русский](README.ru.md)

Open-source firmware for the yellow, one-button **LCR-T4 component and
transistor tester**. Based on Markus Reschke's
[ComponentTester 1.57m](#upstream-resources), it adds graphical pin diagrams,
fixes measurement and calibration errors and comes with automated regression
tests.

Tap TEST to identify a part. The screen shows the reading and which numbered
socket each lead is in, and stays on for 60 seconds. Tap again to measure the
next part. While probing, it shows the battery voltage and a rough charge level.
The RCL monitor in the menu measures one resistor, inductor or capacitor
continuously.

**[Read the guide](https://component-tester.pages.dev/en/)** ·
[Check my board](https://component-tester.pages.dev/en/board/) ·
[Build from source](https://component-tester.pages.dev/en/build/) ·
[Install](https://component-tester.pages.dev/en/install/) and
[adjust](https://component-tester.pages.dev/en/adjust/) ·
[Run the simulator](Firmware/T4-Classic/README.md#simulate-the-lcd)

The pages of the guide are also [here on GitHub](docs/en/index.md).

There is no release to download yet, so you have to build the firmware
yourself. The screens are in English. A Russian build is a
[preview](Firmware/T4-Classic/README.md#build).

## Who is it for?

- **LCR-T4 owners** who prefer the original tester's diagrams and want to
  read each result at their own pace. To measure one part after another
  without pressing TEST, hold it for about 0.7 seconds at startup.
- **People sorting parts or repairing boards** who need to see which way a
  diode conducts or which transistor lead is the base, collector or emitter.
  The diagrams label the socket pins directly.
- **Firmware developers** who want to change the [screen layouts](Firmware/T4-Classic/T4.inc)
  and check them on a simulated 128 × 64 display before programming the chip.

## What's different from ComponentTester 1.57m?

- The startup, probing and result screens are graphical, and the result stays
  on the screen until you measure again or the tester turns off.
- [Bugs are fixed](https://github.com/KapJI/component-tester/pull/3), such as a
  wrong capacitance offset after adjustment, or readings that were lost when a
  part couldn't be discharged.
- The firmware refuses EEPROM data that are erased, damaged or from another
  build, such as one in another language.
- A simulator and regression tests check every change.

The measurement methods are still those of ComponentTester 1.57m, so don't
expect more accurate readings of parts that it already measured correctly.
After the first release, a comparison with Karl-Heinz Kübbeler's
[TransistorTester firmware](https://github.com/kubi48/TransistorTester-source)
and the original factory firmware on the same parts is planned. Methods that
measure better there may then be adopted.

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
[converted](https://component-tester.pages.dev/en/move-calibration/)
before you restore it.

## License

The [ComponentTester+ firmware](Firmware/T4-Classic/) is licensed under the
[European Union Public Licence v1.2 (EUPL-1.2)](LICENSE). Its font for
large values has the [SIL Open Font License 1.1](Firmware/T4-Classic/OFL-1.1.txt).
Other projects and archives in this warehouse retain their own licensing terms.

This is a modified version of Markus Reschke's ComponentTester 1.57m, changed
since 25 December 2026. The [commit history](https://github.com/KapJI/component-tester/commits/main)
has the date of each change.

## Upstream resources

This repository started as a fork of [Transistortester Warehouse](https://github.com/madires/Transistortester-Warehouse).
The [ComponentTester+ source](Firmware/T4-Classic/) is based on the
[original 1.57m archive](Firmware/m-firmware/ComponentTester-1.57m.tgz).
See the [1.57m manual](Documentation/English/ctester-1.57m.pdf) for measurement
methods, adjustment and menu options.

The warehouse's [firmware packages](Firmware/), [documentation](Documentation/),
[hardware designs](Hardware/) and [software](Software/) are still available.
For the wider project, see the [AVR Transistortester project page](https://www.mikrocontroller.net/articles/AVR_Transistortester)
and [main source repository](https://github.com/kubi48/TransistorTester-source).
