---
icon: lucide/circuit-board
---

# Check your board

Testers sold as LCR-T4 look alike but don't all have the same parts. The wrong firmware doesn't work on them, and the original firmware may be impossible to get back. So check these points before you erase or write anything.

| Part | Needed for this firmware |
| --- | --- |
| Main chip | ATmega328P |
| Clock | 8 MHz crystal |
| Display | 128 × 64 pixels with an ST7565R controller |
| Display data line | Pin PD3 of the chip |
| Buttons | One, TEST |

## 1. Read the marking on the main chip

It should say **ATmega328P**, often with more letters such as `MEGA328P-U`. These chips are not supported:

- **LGT8F328**, a chip from another maker that is only partly compatible.
- **APT32F172K8T6**, a completely different chip. Some have a fake Atmel marking, so the marking alone isn't enough. An **LCR-T4 marked FNIRSI** may have an APT32F172K8T6 with a fake ATmega328 marking, according to [indman's comparison of testers](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/Clone-Comparison-Chart.pdf). This firmware only runs on the ATmega328P, so read the marking before you buy a programmer. Even if it says ATmega328P, check [the signature](#2-read-the-chip-signature) before you write anything.

## 2. Read the chip signature

[Connect your programmer](install.md#3-connect-the-programmer) and read the signature. This doesn't change anything on the chip. With a USBasp:

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -v
```

An ATmega328P reports `1E 95 0F`, or `0x1e950f` in older versions of AVRDUDE. If avrdude reports another signature or can't find the chip, stop. Don't use `-F` to override the check.

## 3. Check the display wiring

Some boards have the display's data line on PD1 instead of PD3. The firmware runs on them, but the display stays empty or shows nothing useful.

Before you check the wiring, make sure that the tester has no power. Take the battery out. If a programmer or a separate power supply is connected, disconnect it as in points 1 and 2 of [Start the tester](install.md#6-start-the-tester). Then compare your board with the [pin map](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#board-and-calibration). The other wiring needs the other T4 pin assignment from the [Clones notes](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/Clones) and your own build.

## Next step

If everything matches, [install the firmware](install.md). The steps start with a backup.
