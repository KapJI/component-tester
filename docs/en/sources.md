---
icon: lucide/library
---

# Sources and credits

ComponentTester+ is a modified version of **ComponentTester 1.57m** by Markus Reschke. This page has the original projects and their manuals. They describe many other testers and options, so for the LCR-T4 follow this guide instead.

## Authors

- **Markus Frejek** designed the original AVR transistor tester and presented it in 2009 on [mikrocontroller.net](https://www.mikrocontroller.net/topic/131804).
- **Karl-Heinz Kübbeler** developed it further as the [TransistorTester](https://github.com/kubi48/TransistorTester-source), also called k-firmware. The [project page](https://www.mikrocontroller.net/articles/AVR_Transistortester) describes it.
- **Markus Reschke** wrote the ComponentTester, also called m-firmware, and maintains the [Transistortester Warehouse](https://github.com/madires/Transistortester-Warehouse). This repository started as a fork of it.

The screens for the LCR-T4, the simulator and this guide were added in ComponentTester+. The [history](https://github.com/KapJI/component-tester/commits/main) has every change.

## Manuals

| Manual | Languages |
| --- | --- |
| ComponentTester 1.57m, by Markus Reschke | [English](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf), [German](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/German/ctester-1.57m.pdf), [Czech](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Czech/ctester-1.57m.pdf) |
| ComponentTester 1.50m, by Markus Reschke | [Russian](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/ctester-1.50m.pdf), translated by indman |
| TransistorTester 1.13k, by Karl-Heinz Kübbeler | [English](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ttester-1.13k.pdf), [German](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/German/ttester-1.13k.pdf), [Russian](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/ttester-1.13k.pdf), translated by Sergey Bazykin |
| Comparison of tester models, by indman | [English](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/Clone-Comparison-Chart.pdf), [Russian](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/Clone-Comparison-Chart.pdf) |

The warehouse also has [older versions and manuals of other boards](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation).

## Firmware, hardware and software

- [ComponentTester 1.57m](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware/ComponentTester-1.57m.tgz), the source code that ComponentTester+ is based on, and [older versions](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware)
- [TransistorTester](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/k-firmware) by Karl-Heinz Kübbeler
- [Circuits, boards and adapters](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Hardware) for building or extending a tester
- [Programs for Windows](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Software) that work with a tester

If the warehouse isn't available, an [older version of this repository](https://github.com/KapJI/component-tester/tree/0dfb51b2785f32f935a8ab21ff4e4e2817b5ef21) has a copy of the same files.

## Licenses

ComponentTester+ is licensed under the [EUPL-1.2](https://github.com/KapJI/component-tester/blob/main/LICENSE), like ComponentTester. The optional font of `UI_TERMINUS_VALUES` comes from [Terminus Font](https://terminus-font.sourceforge.net/) and has the [SIL Open Font License 1.1](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/OFL-1.1.txt). The other projects and archives have their own terms.
