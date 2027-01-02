<!--
SPDX-License-Identifier: EUPL-1.2
Copyright (c) 2026 Ruslan Sayfutdinov
-->

# ComponentTester+ for LCR-T4

Custom firmware for the yellow, one-button LCR-T4 with an ATmega328P, 8 MHz crystal and 128 × 64 ST7565R LCD. Based on Markus Reschke’s [ComponentTester 1.57m release](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware). The upstream manual is in [README](./README) and the license is in [EUPL-v1.2.txt](EUPL-v1.2.txt). The font of the large values, used with `UI_TERMINUS_VALUES`, is derived from Terminus Font and has the [SIL Open Font License 1.1](OFL-1.1.txt).

This is a modified version, changed since 25 December 2026. The [commit history](https://github.com/KapJI/component-tester/commits/main/Firmware/T4-Classic) has the date of each change. ComponentTester+ adds graphical startup, probing and result screens and an LCD simulator to ComponentTester 1.57m. It removes the blinking cursor from the graphical screens and enables the RCL monitor and auto-hold with a 60-second timeout.

At startup the tester shows ComponentTester+ and the release tag, such as `v0.1.0`. Development builds show the first seven characters of the Git commit instead. A trailing `*` means there were local changes in this folder. To see the same line before flashing, run `sh ./notice.sh --splash`. Our source archives use their `NOTICE.txt`. A source ZIP from GitHub shows its commit, even for a release, and can't tell if you have changed files. If none of this is there, the screen shows `unknown`.

The [guide](https://component-tester.pages.dev/en/) explains how to use it: [the TEST button](https://component-tester.pages.dev/en/measure/#the-test-button), [the labels on the screens](https://component-tester.pages.dev/en/results/) and the [RCL Monitor](https://component-tester.pages.dev/en/rcl-monitor/).

Without battery monitoring (`BAT_NONE`), or if the battery is shown after probing (`UI_BATTERY_LASTLINE`), the probing screen leaves the battery out. With `SW_C_VLOSS`, capacitors also show Loss, the voltage lost by self-discharge.

Parts with more values, optional E series norm values (such as `SW_R_E24_5_T`), two or three resistors, diodes with a common pin or in series and some special transistors use the text screens of ComponentTester. With the alternative symbols of [config_328.h](config_328.h), such as `SYMBOLS_24X24_ALT1_VFP`, so do all parts with three pins.

[Preview twelve simulated screens](preview.png). The layouts are in [T4.inc](T4.inc). The display driver in [ST7565R.c](ST7565R.c) captures formatted readings from [main.c](main.c). Labels and other readings use [font_6x8_t4.h](bitmaps/font_6x8_t4.h), the large values Terminus Bold in [font_11x22_t4.h](bitmaps/font_11x22_t4.h), and menus and titles Rounded Bold in [font_8x8_t4_bold.h](bitmaps/font_8x8_t4_bold.h). To save flash, they have only the characters needed here, so add a character there before using a new one. The tests fail if one is missing. For the original letters, select `FONT_8X8_T4` instead of `FONT_8X8_T4_BOLD` in [config_328.h](config_328.h). It needs 52 bytes more flash, and the simulator and the font test expect Rounded Bold. With `FONT_8X8_T4` and the other 8×8 fonts, a line of 16 characters can touch the right edge, because most of their letters and digits are wider. If the firmware gets too large, select other large digits in [config.h](config.h) instead of `UI_TERMINUS_VALUES`. `UI_ROUNDED_VALUES` uses [font_9x14_t4.h](bitmaps/font_9x14_t4.h) and saves about 220 bytes. `UI_COMPACT_VALUES` smooths the digits of Rounded Bold and saves about 310 bytes. Both take the units from Rounded Bold. Without any of these options, the large values are the small font with doubled dots, which saves about 490 bytes. Rounded Bold also has the Russian letters, but `FONT_8X8_T4` is for English only. For another language, select a font with its encoding in [config_328.h](config_328.h). The component symbols of [symbols_24x24_vfp.h](bitmaps/symbols_24x24_vfp.h) are packed. After changing them, run `node symbols.cjs` and commit the new [symbols_24x24_t4.h](bitmaps/symbols_24x24_t4.h) too. Board and UI settings are in [config_328.h](config_328.h) and [config.h](config.h).

## Build

From the repository root, change to `Firmware/T4-Classic`. With Arduino AVR GCC 7.3.0 (7.3.0-atmel3.6.1-arduino7) on PATH, run the following commands. [Build the firmware](https://component-tester.pages.dev/en/build/) explains how to install the compiler on Linux, macOS and Windows, and the size of some options.

```sh
make ComponentTester.hex ComponentTester.eep
avr-size -C --mcu=atmega328p ComponentTester
shasum -a 256 ComponentTester.hex
```

With Arduino's AVR GCC 7.3.0 as in GitHub Actions, the `v0.1.0` label gives an English image of 31,768 bytes, leaving 1,000 bytes free. The sizes here use that label. A longer one can take two more bytes of flash and SRAM. For the SHA-256 checksums, see `NOTICE.txt` in the ZIP for the same build and language. Ubuntu's AVR GCC 7.3.0 can give an image that differs by a few bytes.

**Russian is a preview.** To try it in the simulator, comment out `UI_ENGLISH` and uncomment `UI_RUSSIAN` in [config.h](config.h). The menus, messages and result screens are in Russian. Units, symbols such as ESR and Vf, and types such as MOSFET N-ch are the same as in English. The texts are in [var_russian.h](var_russian.h) and [T4_texts.h](T4_texts.h). These files are UTF-8, and the [Makefile](Makefile) lets the compiler convert the texts to Windows-1251 for the font. It has only been tested in the simulator. It uses 32,312 bytes of flash, leaving 456 bytes free. With all measurement options it only fits without `UI_LIVE_DIVIDER`, and has 78 bytes free then. The EEPROM has another layout than in English. The English and Russian builds refuse each other's EEPROM data, so a new language also needs its own `.eep` file. The calibration can be [moved](#move-the-calibration-to-another-layout).

**One firmware can have both languages.** Comment out `UI_ENGLISH` and uncomment `UI_ENGLISH_RUSSIAN` instead. It starts in English. To change it, choose `Language` in the menu. The tester keeps the language when it's off, and the calibration doesn't change. The texts are in [var_english_russian.h](var_english_russian.h), with each translation behind the English one. It only fits without `UI_CENTER_ALIGN`, so comment that out too. Some messages then start at the left instead of the centre. That leaves 114 bytes of flash and 46 bytes of EEPROM free, so there is little room for other tools. With all measurement options it needs to be without `UI_TERMINUS_VALUES` and `UI_LIVE_DIVIDER` instead. Then 56 bytes of flash and 29 bytes of EEPROM are free. It has only been tested in the simulator, too.

Run `sh ./check.sh` with the default English configuration. It builds and tests the English and the Russian firmware and the one with both languages.

## Check

`sh ./check.sh` works in a temporary folder and needs the compiler, Node.js, npm, Git, `zip`, `unzip`, [uv](https://docs.astral.sh/uv/) and [AVRDUDE](https://github.com/avrdudes/avrdude/releases) 7.3 or newer. uv builds the guide for the ZIPs and downloads its tools the first time. AVRDUDE only writes to a chip that it simulates, never to a real one. Ubuntu 24.04 has version 7.1, which can't do that. GitHub Actions runs the same checks on every pull request and on `main`, with the Node.js version in [.node-version](.node-version). It does the following:

- Build the default configuration from scratch, and one that adds `R_MULTIOFFSET`, `CAP_MULTIOFFSET` and `SW_C_VLOSS` to it. Four are built without the RCL monitor: one with `R_MULTIOFFSET` and `CAP_MULTIOFFSET`, one with `SW_C_VLOSS`, one with `SW_R_E24_5_T` and one with the EEPROM layout of the first Classic image. Another one has `UI_COMMA`, two have the digits of `UI_ROUNDED_VALUES` and `UI_COMPACT_VALUES`, one has `UI_SERIAL_COPY` and `UI_SERIAL_COMMANDS` without the IR detector and the optocoupler test, and three have other battery settings: `BAT_NONE`, `UI_BATTERY` with `BAT_EXT_UNMONITORED`, and `UI_BATTERY_LASTLINE`. The last two of these also have a `CYCLE_MAX` of 0 and 255. Four are in Russian: the default configuration, one with `UI_COMMA`, one with `SW_C_VLOSS` instead of the RCL monitor, and one with all three measurement options but without `UI_LIVE_DIVIDER`. The last three have both languages: one without `UI_CENTER_ALIGN`, one with the measurement options but without `UI_TERMINUS_VALUES` and `UI_LIVE_DIVIDER`, and one with `SW_ESR_TOOL` but without `UI_CENTER_ALIGN` and `UI_LIVE_DIVIDER`. Check that each fits the ATmega328P.
- Run the simulator examples below and compare the readings.
- Turn a simulated potentiometer in continuous mode with [live.cjs](live.cjs). It checks the readings and the number of updates per second, also when it's turned quickly, and what happens when the potentiometer is removed, loses contact, holds a charge or TEST is pressed.
- Run the regression tests in [test.cjs](test.cjs). They call the compiled measurement and adjustment functions with simulated ADC and timer inputs.
- Check that the build refuses menu fonts that aren't 8×8, and those with the wrong encoding for Russian, German, `UI_CZECH_2` and `UI_POLISH_2`. Danish still builds, with missing or wrong letters.
- Check that `make upload`, `make prog_fw` and `make prog_ee` don't start the programmer if an image is too large or missing, also when retrying, and that they replace damaged images.
- Build the source archive of `make dist` in English and in Russian and compare the images.
- Extract both ZIPs, write their files to a simulated ATmega328P with the AVRDUDE options of the [installation guide](https://component-tester.pages.dev/en/install/) and compare its flash and EEPROM with the images that the simulator tests.
- Save the [files for a release](#files-for-a-release) if everything passed.

`sh ./check.sh origin/main` also builds that revision, reports the change in memory use and fails on new compiler warnings.

The builds and the tests can also run separately, even on different computers:

```sh
sh ./check.sh --build /tmp/t4-builds origin/main
sh ./check.sh --test /tmp/t4-builds
```

The first command does everything that needs the compiler and saves the images in a new folder. The revision to compare with is optional. The second one runs the simulator and the regression tests with these images and needs only Node.js and npm. Use the same commit for both. If you only changed a test or an expected screen, run just the second one again. With `1/3`, `2/3` or `3/3` behind the folder, it runs only that part of the tests. GitHub Actions does this in three parallel jobs. The files for a release stay in `untested-release` in that folder and aren't saved in `release`.

The simulator compares every pixel with a SHA-256 in [sim.cjs](sim.cjs). Screens that differ are saved in `failed-screens`, and GitHub Actions attaches them to the run, separately for each of its test jobs. If a change is intended, look at the new screen before updating its hash. On every screen it also checks that texts leave the first and the last column free. Only the title bar and the boxes around pin numbers may touch the edge.

### Files for a release

After all checks have passed, `check.sh` saves the images that it has tested in `release/VERSION`:

- one ZIP for English and one for Russian, each with the matching `ComponentTester.hex` and `ComponentTester.eep`, the [guide](https://github.com/KapJI/component-tester/blob/main/docs/README.md#pages-in-the-zips) of the same commit and a `README.html` that links to it
- the source archive of `make dist`
- `SHA256SUMS`

Each has a `NOTICE.txt` from [notice.sh](notice.sh) with the version, commit, source and licenses. In the ZIPs it also has the board, the language, the address of the calibration and the checksums of both images. An unpacked source archive keeps its notice. In a source ZIP from GitHub, Git has written the commit into `notice.sh`, because [.gitattributes](.gitattributes) asks for it. Such a notice has no date and says that later changes are unknown.

Set `release` in [notice.sh](notice.sh) before tagging a release. A matching tag such as `v0.1.0` takes precedence over prereleases on the same commit. Otherwise the latest matching prerelease wins, for example `v0.1.0-rc.10` over `v0.1.0-rc.2`. Tags longer than eight characters use the whole line without the board name. They can have at most 15 characters, so that both edges of the display stay free. Other commits get names such as `v0.1.0-dev-1a2b3c4`. If files in this folder have been changed, or if there are new ones that aren't in Git, `-modified` is added. The source archive here has only files that are in Git, but `make dist` also takes new `.c`, `.h` and `.S` files.

GitHub Actions attaches the files as `release` to each run on `main` and for each tag that starts with `v`, after all tests have passed. The files in `untested-release` are the same ones before the tests, and are deleted after a day. `simulator-inputs` has the images and symbols of all builds for the test jobs, not for a tester. The run fails if the tag differs from the version selected by `notice.sh`. The files have only been tested in the simulator, so check them on the tester before publishing them.

## Flash

These are the steps with the source code. [Install the firmware](https://component-tester.pages.dev/en/install/) explains the connection, a full backup and how to do it without a compiler.

`make upload` writes the firmware and the default EEPROM image, so it **erases your calibration**.

The commands below use the default programmer of the [Makefile](Makefile), an AVRISP mkII or compatible. For another one, change the `avrdude` options in steps 1 and 3 and pass the same values in step 2. For a USBasp that's `-c usbasp -P usb -B 20` and `make upload PROGRAMMER=usbasp PORT=usb OPTIONS="-B 20"`. To see the upload command without running it, add `-n`.

1. Back up the EEPROM twice and compare the files.

   ```sh
   avrdude -c avrispmkII -P usb -B 1.0 -p m328p -U eeprom:r:backup.bin:r
   avrdude -c avrispmkII -P usb -B 1.0 -p m328p -U eeprom:r:backup2.bin:r
   cmp backup.bin backup2.bin
   ```

2. Run `make upload`.
3. If the backup comes from the same build, or one with exactly the same texts and tables, restore it with the command below. If it's from another default build, such as an older one with `#1` and `#2` in the menu, one without the RCL monitor or in another language, [move the calibration](#move-the-calibration-to-another-layout) first. Otherwise [run Adjustment](https://component-tester.pages.dev/en/adjust/) and save it to Socket.

   ```sh
   avrdude -c avrispmkII -P usb -B 1.0 -p m328p -U eeprom:w:backup.bin:r
   ```

The EEPROM also holds texts and tables, and enabling or disabling features moves them. The RCL monitor moved them too, so full backups from before it was added don't fit: the tester shows "EEPROM mismatch". The new screens don't move anything. The calibration can be [moved](#move-the-calibration-to-another-layout). Without `SW_MONITOR_RCL` the calibration is still at the address of the first Classic image. The firmware checks at startup that the texts and tables are those of its own build, also after a shorter `.eep` file has replaced only the start of the data. If the tester shows "EEPROM mismatch" and turns off, write the `.eep` file of the same build. Damaged data give the same message. Holding TEST at startup doesn't skip the check, because the tester needs the tables to discharge the probes and to measure. The check doesn't include the calibration itself.

The checksum comes from the build: the `Makefile` links the firmware, reads the EEPROM data and links it again with their size and checksum. Data of the same build, or of another one with exactly the same texts and tables, are accepted, so a backup stays valid after a change that affects only the code. In the default English, Russian and bilingual builds, and in any other build whose menu texts have changed, full backups from before the new names don't fit, although the calibration has kept its address. Socket and Leads need the space of texts for `UI_TEST_PAGEMODE`. With this option, and with both languages without an IR receiver, the profiles are therefore still called `#1` and `#2`. Back takes the place of two battery texts that aren't shown, and Start is also a text of the optocoupler test. A few optional combinations have no room for one of them and show Exit or Adjustment there, for example both languages with `BAT_NONE` or without `SW_OPTO_COUPLER`. Builds in other languages with other adjustment profiles, such as `R_MULTIOFFSET` or `CAP_MULTIOFFSET`, now also store a layout identifier. It moves their calibration by one byte, so their older full backups don't fit.

### Move the calibration to another layout

The adjustment profiles have the same format with and without the RCL monitor and in all languages, but another address:

| Default build | Start | Bytes |
| --- | --- | --- |
| English without the monitor, such as the first Classic image | 731 (0x2DB) | 22 |
| English with the monitor | 743 (0x2E7) | 22 |
| Russian (`UI_RUSSIAN`) with the monitor | 807 (0x327) | 22 |
| Older Russian one with the monitor, before version `9e6a9aa` | 813 (0x32D) | 22 |
| Both languages (`UI_ENGLISH_RUSSIAN`) with the monitor | 955 (0x3BB) | 22 |
| Older one with both languages and the monitor | 984 (0x3D8) | 22 |

[Move your calibration](https://component-tester.pages.dev/en/move-calibration/) explains it without a compiler, also for Windows. With the compiler, copy the profiles from the backup after building into a copy of the new EEPROM image. `skip` is the start in the backup and `seek` the one in the new image. Stop if a command shows an error. This moves them from the first Classic image to the English build with the monitor:

```sh
avr-objcopy -Iihex -Obinary ComponentTester.eep moved.bin &&
dd if=backup.bin of=moved.bin bs=1 skip=731 seek=743 count=22 conv=notrunc
```

Then follow the steps above and write `moved.bin` instead of `backup.bin` in step 3. Don't change `ComponentTester.eep` itself: `make upload` and `make prog_ee` create it again and write the defaults. Afterwards use Show Values in the Adjustment menu to check the calibration.

These addresses are only for the default configuration, and those with Russian can still change. For other builds with the same profile format, the start is the lower address of `NV_Adjust_1` and `NV_Adjust_2` in the output of `avr-nm ComponentTester`, without the leading `0081`. That address is hexadecimal.

## Board and calibration

The LCD uses PD0 for reset, PD1 for command/data, PD2 for clock, PD3 for serial data and PD5 for chip select. The board uses contrast 11, no flips and zero column offset.

A chip erase also clears calibration on this board. Back up the full 1,024-byte EEPROM and verify the backup before erasing. For a build with the same texts and tables, restore the saved EEPROM and verify the readback. The generated ComponentTester.eep contains defaults. The profile Socket loads on a normal startup.

## Simulate the LCD

After building, use Node.js and npm to run the simulator. It injects example readings and decodes LCD signals from the AVR program. It checks rendering and button behaviour without measuring real components.

```sh
npm install --ignore-scripts --no-save avr8js@0.21.1
avr-objcopy -Iihex -Obinary ComponentTester.hex flash.bin
avr-objcopy -Iihex -Obinary ComponentTester.eep eeprom.bin
avr-nm -n ComponentTester > symbols
avr-objdump -d ComponentTester > dis
for f in r r13 r23 cap glyph unit ecap esr leak loss diode schottky wide prefix label reverse dual l pot none \
  npn pnp npnd clamp nmos pmos depl idss jfet jfet-diode vth igbt scr triac put ujt discharge battery residual
do
  node sim.cjs "$f"
done
for f in r none
do
  node sim.cjs "$f" tap
  node sim.cjs "$f" menu
  node sim.cjs "$f" hold
  node sim.cjs "$f" continuous
done
node sim.cjs r timeout
node sim.cjs r adjust
node sim.cjs r profiles
node sim.cjs r profiles-continuous
node sim.cjs r pwm
node sim.cjs r ir
node sim.cjs r opto
node sim.cjs r erased
node sim.cjs r damaged
node sim.cjs r defaults
for f in r l cap none battery
do
  node sim.cjs "$f" monitor
done
```

The `pot` examples are potentiometers, except for the last three, which stay lines of text: `pot-delta` has three resistors, `pot-twice` has two between the same pins and `pot-zero` has no resistance. The `wide` example has values that need almost the whole width of the display. The `glyph`, `unit`, `prefix` and `label` examples damage a unit or label in the EEPROM after the check at startup. `loss-only` is for builds with `SW_C_VLOSS`. A build with `UI_SERIAL_COMMANDS` waits for TEST before it starts measuring, so the simulator presses it. The `battery`, `residual` and `discharge` examples fail to discharge the probes before, during and after measuring, `tap` presses TEST once, `menu` twice, `hold` longer to turn off, `continuous` turns the tester on in continuous mode, with `none` until it turns itself off after `CYCLE_MAX` attempts, `monitor` and `adjust` start the RCL monitor and Adjustment from the menu, `profiles` adjusts, saves and loads with the simulated TEST button, which it holds long enough to select an item twice, and also starts with and loads damaged values, `profiles-continuous` does that in continuous mode, `pwm`, `ir` and `opto` the PWM tool, the IR detector with an NEC and a Kaseikyo code and the optocoupler test, `low` starts with a low battery, `drained` has one 10 s after the result, `erased` starts with an empty EEPROM, `damaged` with one wrong bit in the probe table while TEST is held, and `defaults` holds TEST with the right data to start with the default calibration. For a build with both languages, set `T4_LANGUAGE` to `en` or `ru`. There `node sim.cjs r language` changes the language in the menu. `node sim.cjs r esr-tool` is for builds with `SW_ESR_TOOL`. For builds with other battery settings, `node sim.cjs r battery-none`, `battery-voltage` and `battery-external` check only the probing screens. Each example produces a 128 × 64 PGM file. The preview enlarges those pixels and approximates the green backlight. The timeout check counts 12,000 five-millisecond waits and checks that PD6 goes low. The 60.36-second estimate includes 16,384 oscillator startup cycles per wake that the simulator omits. Check timing, calibration and accuracy on the physical board after installation.
