<!--
SPDX-License-Identifier: EUPL-1.2
Copyright (c) 2026 Ruslan Sayfutdinov
-->

# T4 Classic

Custom firmware for the yellow, one-button LCR-T4 with an ATmega328P, 8 MHz crystal and 128 × 64 ST7565R LCD. Based on Markus Reschke’s [ComponentTester 1.57m release](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware). The upstream manual is in [README](./README) and the license is in [EUPL-v1.2.txt](EUPL-v1.2.txt).

**Modified on 25 December 2026.** T4 Classic adds graphical result screens and an LCD simulator to ComponentTester 1.57m and enables auto-hold with a 60-second timeout.

Press TEST briefly to measure once and hold the result for 60 seconds. Tap to measure again or double-press for the menu. Hold TEST for about 0.7 seconds at startup to select continuous mode for that session. Release it within 2 seconds. A longer hold also ignores your saved calibration and uses the defaults for that session.

[Preview eight simulated screens](preview.png). The result layouts are in [T4.inc](T4.inc). The display driver in [ST7565R.c](ST7565R.c) captures formatted readings from [main.c](main.c). Board and UI settings are in [config_328.h](config_328.h) and [config.h](config.h).

## Build

From the repository root, change to `Firmware/T4-Classic`. With Arduino AVR GCC 7.3.0 (7.3.0-atmel3.6.1-arduino7) on PATH, run the following commands.

```sh
make ComponentTester.hex ComponentTester.eep
avr-size -C --mcu=atmega328p ComponentTester
shasum -a 256 ComponentTester.hex
```

The current image uses 32,032 bytes of flash, leaving 736 bytes free. Its HEX file has SHA-256 `288020856797c736a4eabf10a50616e4e0433c0aa33b7aa46c7b070282caa827`, built with Ubuntu's AVR GCC 7.3.0. That compiler also reproduced the first Classic image, which was built with the Arduino one.

## Check

`./check.sh` works in a temporary folder and needs the compiler, Node.js and npm. GitHub Actions runs the same script on every pull request and on `master`, with the Node.js version in [.node-version](.node-version). It does the following:

- Build the default configuration from scratch, and also one with `R_MULTIOFFSET` and `CAP_MULTIOFFSET` and one with `SW_C_VLOSS`. Check that each fits the ATmega328P.
- Run the simulator examples below and compare the readings.
- Run the regression tests in [test.cjs](test.cjs). They call the compiled measurement and adjustment functions with simulated ADC and timer inputs.
- Check that `make upload`, `make prog_fw` and `make prog_ee` don't start the programmer if an image is too large or missing, also when retrying, and that they replace damaged images.
- Build the source archive of `make dist` and compare the images.

`./check.sh origin/master` also builds that revision, reports the change in memory use and fails on new compiler warnings.

The simulator compares every pixel with a SHA-256 in [sim.cjs](sim.cjs). Screens that differ are saved in `failed-screens`, and GitHub Actions attaches them to the run. If a change is intended, look at the new screen before updating its hash.

## Flash

`make upload` writes the firmware and the default EEPROM image, so it **erases your calibration**.

The commands below use the default programmer of the [Makefile](Makefile), an AVRISP mkII or compatible. For another one, change the `avrdude` options in steps 1 and 3 and pass the same values in step 2. For a USBasp that's `-c usbasp -P usb -B 20` and `make upload PROGRAMMER=usbasp PORT=usb OPTIONS="-B 20"`. To see the upload command without running it, add `-n`.

1. Back up the EEPROM twice and compare the files.

   ```sh
   avrdude -c avrispmkII -P usb -B 1.0 -p m328p -U eeprom:r:backup.bin:r
   avrdude -c avrispmkII -P usb -B 1.0 -p m328p -U eeprom:r:backup2.bin:r
   cmp backup.bin backup2.bin
   ```

2. Run `make upload`.
3. If the backup comes from a build with the same EEPROM layout, restore it with the command below. Otherwise run Adjustment again and save it to profile 1.

   ```sh
   avrdude -c avrispmkII -P usb -B 1.0 -p m328p -U eeprom:w:backup.bin:r
   ```

The EEPROM also holds texts and tables, and enabling or disabling features moves them. The default configuration still has the layout of the first Classic image, so its backups stay valid. Builds with other adjustment profiles, such as `R_MULTIOFFSET` or `CAP_MULTIOFFSET`, store a layout identifier. They refuse the EEPROM data of other layouts, and the default build refuses theirs. Data of such builds from before the identifier was added can't be told apart, so write the `.eep` file and run Adjustment again. If the tester shows "EEPROM mismatch" and turns off, write the `.eep` file of the same build.

## Board and calibration

The LCD uses PD0 for reset, PD1 for command/data, PD2 for clock, PD3 for serial data and PD5 for chip select. The board uses contrast 11, no flips and zero column offset.

A chip erase also clears calibration on this board. Back up the full 1,024-byte EEPROM and verify the backup before erasing. For a compatible 1.57m build, restore the saved EEPROM and verify the readback. The generated ComponentTester.eep contains defaults. Profile 1 loads on a normal startup.

## Simulate the LCD

After building, use Node.js and npm to run the simulator. It injects example readings and decodes LCD signals from the AVR program. It checks rendering and button behaviour without measuring real components.

```sh
npm install --ignore-scripts --no-save avr8js@0.21.1
avr-objcopy -Iihex -Obinary ComponentTester.hex flash.bin
avr-objcopy -Iihex -Obinary ComponentTester.eep eeprom.bin
avr-nm -n ComponentTester > symbols
avr-objdump -d ComponentTester > dis
for f in r r13 r23 cap leak loss diode schottky reverse npn pnp dual l none discharge battery residual
do
  node sim.cjs "$f"
done
node sim.cjs r tap
node sim.cjs r menu
node sim.cjs r continuous
node sim.cjs r timeout
node sim.cjs r erased
```

The `battery`, `residual` and `discharge` examples fail to discharge the probes before, during and after measuring, `menu` presses TEST twice, and `erased` starts with an empty EEPROM. Each example produces a 128 × 64 PGM file. The preview enlarges those pixels and approximates the green backlight. The timeout check counts 12,000 five-millisecond waits and checks that PD6 goes low. The 60.36-second estimate includes 16,384 oscillator startup cycles per wake that the simulator omits. Check timing, calibration and accuracy on the physical board after installation.
