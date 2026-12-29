<!--
SPDX-License-Identifier: EUPL-1.2
Modified by Ruslan Sayfutdinov since 2026-12-25
-->

# ComponentTester+

English · [Русский](README.ru.md)

Open-source firmware for the yellow, one-button **LCR-T4** component and
transistor tester. It's based on Markus Reschke's ComponentTester 1.57m, shows
how a part is connected and fixes measurement and calibration errors.

Insert a part and press TEST. The tester shows what it is, its values and which
lead is in which numbered socket. The result stays on the screen for 60 seconds.
The RCL monitor in the menu measures a resistor, inductor or capacitor
continuously.

<img src="docs/en/images/lcd/capacitor.png" width="306" alt="Result screen: Capacitor, 12.11 µF, ESR 1.39 ohm, leakage 3.63 µA, between sockets 1 and 3"> <img src="docs/en/images/lcd/npn.png" width="306" alt="Result screen: BJT NPN, hFE e 214, Vbe 663 mV, Cbe 19 pF, collector in socket 1, base in socket 2, emitter in socket 3"><br>
<img src="docs/en/images/lcd/mosfet.png" width="306" alt="Result screen: MOSFET N-ch enh., Vth 3210 mV, Cgs 2100 pF, Rds 0.02 ohm, body diode from S to D with Vf 512 mV, drain in socket 2, gate in socket 1, source in socket 3"> <img src="docs/en/images/lcd/diode.png" width="306" alt="Result screen: Diode, Vf 668 mV, C 7 pF, the diode's triangle points from socket 2 to socket 1">

The screens come from a simulator with example readings.

## Getting started

1. [Check your board](https://component-tester.pages.dev/en/board/), because
   testers that look the same can have different chips.
2. [Install the firmware](https://component-tester.pages.dev/en/install/),
   starting with a backup.
3. [Adjust the tester](https://component-tester.pages.dev/en/adjust/),
   [measure a part](https://component-tester.pages.dev/en/measure/) and see how
   to [read the result](https://component-tester.pages.dev/en/results/).

The **[guide](https://component-tester.pages.dev/en/)** also helps with
[problems](https://component-tester.pages.dev/en/troubleshooting/). Its pages
are [here on GitHub](docs/en/index.md) too.

## What's improved

Compared with ComponentTester 1.57m:

- **Graphical screens** for startup, probing and results. The diagrams show the
  socket number of each lead.
- **[Bugs are fixed](https://github.com/KapJI/component-tester/pull/3)**, such as
  a wrong capacitance offset after adjustment, or readings that were lost when a
  part couldn't be discharged.
- **EEPROM data are checked** at startup. The tester refuses them if they are
  erased, damaged or from another build.
- **Russian** menus, messages and results are available in a separate build.
- **Automated tests** check every change in a simulator.

The measurement methods are the same, so don't expect more accurate readings of
parts that 1.57m already measured correctly.

## Supported hardware

Only LCR-T4 boards with an **ATmega328P** at 8 MHz and an **ST7565R** display with
its data line on **PD3**. Boards that look the same can have an LGT8F328 or
APT32F172K8T6, and this firmware doesn't work on them.

> **[Make a backup](https://component-tester.pages.dev/en/install/#4-back-up-the-tester)
> before you write anything.** Erasing the chip also erases its calibration. If the
> factory firmware is read-protected, you can't get it back.

After an update, the
[calibration may have to be moved](https://component-tester.pages.dev/en/move-calibration/).

## Downloads

There is no release to download yet, so
[build the firmware](https://component-tester.pages.dev/en/build/) yourself.
[Releases](https://github.com/KapJI/component-tester/releases) will have separate
files for English and Russian. The current version has only been tested in the
simulator, in both languages.

## Development

- [Firmware](Firmware/T4-Classic/README.md): source code, options and tests
- [Simulator](Firmware/T4-Classic/README.md#simulate-the-lcd): see the screens
  without a tester
- [Guide](docs/README.md): change or translate its pages

Found a bug? [Report it](https://github.com/KapJI/component-tester/issues).

## License and credits
<a name="upstream-resources"></a>

ComponentTester+ is licensed under the [EUPL-1.2](LICENSE). The font of the large
values has the [SIL Open Font License 1.1](Firmware/T4-Classic/OFL-1.1.txt).

It's a modified version of ComponentTester 1.57m by Markus Reschke, changed since
25 December 2026. The
[history](https://github.com/KapJI/component-tester/commits/main) has the date of
each change. The project goes back to the testers of Markus Frejek and Karl-Heinz
Kübbeler. [Sources and credits](https://component-tester.pages.dev/en/sources/)
has their manuals, firmware and hardware designs.
