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
- **APT32F172K8T6**, a completely different chip. Some have a fake Atmel marking, so the marking alone isn't enough.

## 2. Read the chip signature

Connect your programmer and read the signature. This doesn't change anything on the chip. With a USBasp:

```sh
avrdude -c usbasp -P usb -B 20 -p m328p
```

An ATmega328P reports `1E 95 0F`. If avrdude reports another signature or can't find the chip, stop. Don't use `-F` to override the check.

## 3. Check the display wiring

Some boards have the display's data line on PD1 instead of PD3. The firmware runs on them, but the display stays empty or shows nothing useful. Compare your board with the [pin map](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#board-and-calibration). The other wiring needs the other T4 pin assignment from the [Clones notes](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/Clones) and your own build.

## Next step

If everything matches, follow the steps to [build](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#build) and [flash](https://github.com/KapJI/component-tester/blob/master/Firmware/T4-Classic/README.md#flash) the firmware. Back up the EEPROM first, because it holds your calibration.
