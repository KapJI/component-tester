---
title: LCR-T4 firmware
icon: lucide/house
---

# ComponentTester+ for LCR-T4

ComponentTester+ is open-source firmware for the yellow, one-button **LCR-T4** component tester. Put a resistor, capacitor, coil, diode or transistor into the socket and press TEST. The tester shows what it is, its values and which lead is in which numbered hole.

![Startup screen: a chip with the name ComponentTester+, below it LCR-T4 and v0.1.0](images/startup.png)

The screens in this guide come from the compiled firmware running in a simulator with example readings. They show the exact texts and symbols that you see on the tester.

## Which tester is it for?

Only for LCR-T4 boards with an **ATmega328P** chip. Boards that look the same can have another chip, so [check your board](board.md) before you change anything.

## Where to start

- **The firmware is already installed:** [measure a first part](measure.md) and then see how to [read the result](results.md).
- **You want to install it:** [check your board](board.md) first. Then [install the firmware](install.md) and [adjust the tester](adjust.md). There's no release to download yet, so you have to [build the firmware](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#build) yourself.
- **Something doesn't work:** see [Troubleshooting](troubleshooting.md).

## Language on the tester

The tester's own texts are in **English**. The firmware can also be built in **Russian**, which is a preview. Each of these has only one language, so you can't change it in the menu. This guide uses the English texts.

If you build the firmware yourself, it can also have [both languages](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#build). Then you choose one in the menu under **Language**, or "Язык" in Russian.

## Version of this guide

The [site](https://component-tester.pages.dev/en/) is for the newest version of the firmware. Each ZIP has the guide for its own version, which also works without internet. Extract the whole ZIP and open `README.html` in your browser. The guide is in the folder `guide`.
