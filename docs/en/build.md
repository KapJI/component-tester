---
icon: lucide/hammer
---

# Build the firmware

Build the firmware yourself if you want both languages in one image, other options or your own changes. You don't need a tester for that: a simulator can show the screens.

## 1. Install the tools

You need GNU Make and the AVR compiler of Arduino, version 7.3.0-atmel3.6.1-arduino7. It gives the same files as ours, byte for byte. [Arduino CLI](https://docs.arduino.cc/arduino-cli/installation) installs this compiler. You don't need the Arduino IDE. Git is optional for building, but the [full test suite](#5-test-your-build) needs it.

**Ubuntu and Debian:**

```sh
sudo apt install git make curl
mkdir -p ~/.local/bin
curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR=~/.local/bin sh
export PATH="$HOME/.local/bin:$HOME/.arduino15/packages/arduino/tools/avr-gcc/7.3.0-atmel3.6.1-arduino7/bin:$PATH"
```

**macOS:** With [Homebrew](https://brew.sh/), run the commands below. On a Mac with an Apple chip, the compiler also needs Rosetta: `softwareupdate --install-rosetta`.

```sh
xcode-select --install
brew install arduino-cli
export PATH="$HOME/Library/Arduino15/packages/arduino/tools/avr-gcc/7.3.0-atmel3.6.1-arduino7/bin:$PATH"
```

**Windows:** Build in [WSL](https://learn.microsoft.com/windows/wsl/install), the Linux system in Windows. Run `wsl --install` in PowerShell as administrator, restart the computer and open Ubuntu. Then follow the steps for Ubuntu there. Nobody has tried this yet.

The `export` line only applies to this terminal, so repeat it if you open another one. Now install the compiler on any of these systems:

```sh
arduino-cli core update-index
arduino-cli core install arduino:avr@1.8.8
avr-gcc --version
```

The last command has to show **7.3.0**.

## 2. Build the default firmware

```sh
git clone --depth 1 https://github.com/KapJI/component-tester.git
cd component-tester/Firmware/T4-Classic
make ComponentTester.hex ComponentTester.eep
avr-size -C --mcu=atmega328p ComponentTester
```

Without Git, open the [repository](https://github.com/KapJI/component-tester), choose **Code > Download ZIP** and extract it. Open a terminal in its folder `Firmware/T4-Classic` and run the last two commands there.

The last command shows how much memory it uses. The files are in the same folder:

| File | What it is |
| --- | --- |
| `ComponentTester.hex` | The firmware for the flash memory |
| `ComponentTester.eep` | Its texts, tables and default settings for the EEPROM |
| `ComponentTester` | The program with its symbols, for the simulator and `avr-size` |

`ComponentTester.hex` and `ComponentTester.eep` belong together, so always write both from the same build.

Run `sh ./notice.sh --splash` to see the version line before flashing. A release shows its tag. Other builds show the first seven characters of the Git commit, with a `*` if you changed files in the firmware folder.

A build from the ZIP shows the commit that you downloaded, also if it's a release. Without Git it can't detect your changes, so there's no `*`.

The version is part of the firmware, so the checksum changes with it. To check a build, run `sha256sum ComponentTester.hex` or, on macOS, `shasum -a 256 ComponentTester.hex`. Compare the result with `NOTICE.txt` in the ZIP for the same version and language, using the same compiler and settings.

## 3. Choose the language

Open `config.h` in the same folder with a text editor and look for `UI_ENGLISH`. Exactly one language can be active. The others have `//` in front:

| Language on the tester | Active line |
| --- | --- |
| English | `#define UI_ENGLISH` |
| Russian | `#define UI_RUSSIAN` |
| Both, with **Language** in the menu | `#define UI_ENGLISH_RUSSIAN` |

With both languages, also put `//` in front of `UI_CENTER_ALIGN`, because the firmware is too large otherwise. Some messages then start at the left edge instead of the centre.

Run `make ComponentTester.hex ComponentTester.eep` again after each change. The two builds with Russian have only been tested in the simulator so far. The other languages in the list come from ComponentTester 1.57m. They need another font, show the new screens in English and aren't tested.

## 4. Change options

Most options are in `config.h`, with an explanation above each one. Remove the `//` to switch one on, or add it to switch one off. The default build in English has about 1,000 bytes of flash left, and `make` stops with an error if a build is too large. So they don't all fit together. These are some useful ones, with their size in the English build:

| Option | What it does | Flash |
| --- | --- | --- |
| `UI_COMMA` | Decimal comma instead of a point | 0 |
| `R_MULTIOFFSET` | A resistance offset for each pair of probes | +220 bytes |
| `CAP_MULTIOFFSET` | A capacitance offset for each pair of probes | +170 bytes |
| `SW_C_VLOSS` | Voltage loss of capacitors | +340 bytes |
| `SW_ESR_TOOL` | An ESR tool in the menu | +170 bytes |
| `SW_R_E24_5_T` | The nearest E24 values of a resistor, on a text screen | +1,060 bytes |
| `UI_TERMINUS_VALUES` | Smooth large digits, on by default | −490 bytes without it |
| `UI_ROUNDED_VALUES` | Rounded large digits with smaller units, instead of `UI_TERMINUS_VALUES` | −220 bytes |
| `UI_COMPACT_VALUES` | Bolder large digits with smaller units, instead of `UI_TERMINUS_VALUES` | −310 bytes |
| `UI_LIVE_DIVIDER` | The [live view of a potentiometer](resistors.md#turn-it-in-continuous-mode), on by default | −340 bytes without it |
| `SW_MONITOR_RCL` | The [RCL Monitor](rcl-monitor.md), on by default | −410 bytes without it |
| `SW_OPTO_COUPLER` | The optocoupler test, on by default | −830 bytes without it |
| `SW_IR_RECEIVER` | The test of infrared remote controls, on by default | −2,170 bytes without it |

Our tests only cover some combinations. The [firmware README](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#check) lists them.

**Another language or option can move your calibration** to another place in the EEPROM. The tester then refuses an old EEPROM backup. [Adjust the tester](adjust.md) again after installing such a build. For the default builds you can also [move your calibration](move-calibration.md).

The settings of the board, such as the pins of the display, are in `config_328.h`. The defaults are for the [supported board](board.md). The layouts of the graphical screens are in `T4.inc`. The [firmware README](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md) explains the fonts and symbols.

## 5. Test your build

The simulator runs the compiled firmware with example readings and saves the screens as pictures. Use it to [test a customised build](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#simulate-the-lcd). An example can also fail because your option changes its screen, so look at the picture then.

`sh ./check.sh` builds the firmware in 20 variants and [runs all tests](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#check). It switches the options itself, so it only works with the default English configuration. Run it before you change any options.

Both need [Node.js](https://nodejs.org/) 24, and `check.sh` also Git, `zip`, `unzip`, [uv](https://docs.astral.sh/uv/) and [AVRDUDE](https://github.com/avrdudes/avrdude/releases) 7.3 or newer.

Neither of them checks real measurements, so compare a few known parts on the tester afterwards.

## 6. Install your build

[Check your board](board.md) first. Then follow [Install the firmware](install.md), but skip step 2 and run the commands in the folder with your two files. **Don't skip the backup.**

In WSL, copy both files to a folder in Windows and run AVRDUDE in PowerShell there, because WSL doesn't see the programmer:

```sh
mkdir -p /mnt/c/component-tester
cp ComponentTester.hex ComponentTester.eep /mnt/c/component-tester
```
