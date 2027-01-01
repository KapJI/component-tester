---
icon: lucide/download
---

# Install the firmware

You write the firmware from a computer with the free program **AVRDUDE** and a USB programmer. You don't need a compiler for this.

There's no release to download yet. Until then, [build the firmware](build.md) yourself, skip step 2 and use your own `ComponentTester.hex` and `ComponentTester.eep` in step 5. Nobody has followed this page with a downloaded ZIP yet.

**Installing erases the firmware on the tester and its calibration.** The original firmware can be protected against reading. Then it can't be saved, and there's no way back to it. So do the steps in this order and stop if something doesn't match.

## What you need

- A tester that passes all points of [Check your board](board.md).
- A **USBasp** programmer with 5 V. For an AVRISP mkII see [Another programmer](#another-programmer).
- Wires from the programmer to the tester.
- The ZIP with your language, `en` for English or `ru` for Russian, and `SHA256SUMS`. You don't need the other files of the release. The ZIP has two files that belong together: `ComponentTester.hex` is the firmware, and `ComponentTester.eep` has its texts and default settings.

## 1. Install AVRDUDE

**Windows:** Download `avrdude-v8.3-windows-x64.zip` or a newer version from the [AVRDUDE releases](https://github.com/avrdudes/avrdude/releases) and extract it to `C:\avrdude`. Open PowerShell and run this command. It only applies to this window, so repeat it if you open another one.

```powershell
$env:Path += ";C:\avrdude"
```

Many USBasp programmers work without installing a driver. If AVRDUDE doesn't find yours, install the **WinUSB** driver for it with [Zadig](https://zadig.akeo.ie/). Make sure that you select the USBasp there, because this replaces the driver of the selected device.

**macOS:** With [Homebrew](https://brew.sh/), run:

```sh
brew install avrdude
```

**Ubuntu and Debian:** The second command allows you to use a USBasp without `sudo`. Unplug the programmer afterwards and plug it in again.

```sh
sudo apt install avrdude
echo 'SUBSYSTEM=="usb", ATTRS{idVendor}=="16c0", ATTRS{idProduct}=="05dc", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/55-usbasp.rules
sudo udevadm control --reload
```

## 2. Check the download

Open a terminal in the folder with the ZIP and calculate its checksum:

| System | Command |
| --- | --- |
| Windows, in PowerShell | `Get-FileHash *.zip` |
| macOS | `shasum -a 256 *.zip` |
| Linux | `sha256sum *.zip` |

It has to be the same as in `SHA256SUMS`. Capital and small letters don't matter. Otherwise download the ZIP again.

Then extract the whole ZIP and open `README.html` in the new folder with your browser. It says which board and language the files are for, and links to these pages for reading without internet. If it doesn't open, open `guide/en/install.html` instead.

Open the terminal in the folder with `ComponentTester.hex` and run all commands below there.

## 3. Connect the programmer

Six signals have to be connected:

| Signal | 10-pin plug of the USBasp | 6-pin plug | Pin of the ATmega328P with 32 pins |
| --- | --- | --- | --- |
| MOSI | 1 | 4 | 15 |
| MISO | 9 | 1 | 16 |
| SCK | 7 | 3 | 17 |
| RESET | 5 | 5 | 29 |
| VCC, 5 V | 2 | 2 | 4 or 6 |
| GND | 10 | 6 | 3 or 5 |

The signals of the USBasp are often printed on its case. The boards of the testers have different contacts for them, and not all are labelled.

These points are for a USBasp. For an AVRISP mkII, do point 1 and then go on with [Another programmer](#another-programmer).

1. Take the battery out of the tester and the part out of the socket. Make sure both the programmer and any external power supply are disconnected. If either is still connected to the tester, do points 1 and 2 of [step 6](#6-start-the-tester) first. Then use a multimeter to find out which contact on the board is connected to which pin of the chip. A dot marks pin 1, and you count from there counterclockwise.
2. If the USBasp has a jumper for the voltage, set it to **5 V**. The programmer powers the tester.
3. While the USBasp isn't plugged into the computer, connect the six signals.
4. Check that VCC and GND aren't swapped or connected with each other. Then plug in the USBasp. The tester may now start, show that the battery is low and then "Bye!". The original firmware shows something like "4.61V low", ComponentTester+ a screen with the title "Battery low". That's normal without the battery.
5. Read the signature with the command below. This doesn't change anything.

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -v
```

Near the end it has to show the signature `1E 95 0F`, or `0x1e950f` in older versions. If not, see [Connection problems](#connection-problems).

## 4. Back up the tester

First read the protection (lock bits) and the fuses, which are the basic settings of the chip:

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -U lock:r:-:h -U lfuse:r:-:h -U hfuse:r:-:h -U efuse:r:-:h
```

It shows four values. Write them down. This guide never changes the fuses, because wrong ones can lock you out of the chip.

The first value contains the lock bits. **`0xff`** means that nothing is protected. If the value ends in `0`, `4`, `8` or `c`, for example `0xfc`, the chip is read-protected, so you cannot back up the original firmware or calibration. You can still install ComponentTester+, but you won't be able to restore the original firmware afterwards. Continue to [step 5](#5-write-the-firmware). For all other values, including `0xff`, make the backup as described below. The [datasheet](https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf#page=241) explains the lock bits.

Make a new folder for the backup, so that you don't overwrite an older one. If the folder already exists, choose another name.

```sh
mkdir tester-backup
cd tester-backup
```

Now read the firmware and the calibration, both twice. `-A` keeps empty bytes at the end, so that the files are complete.

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -A -U flash:r:flash1.bin:r -U eeprom:r:eeprom1.bin:r
avrdude -c usbasp -P usb -B 20 -p m328p -A -U flash:r:flash2.bin:r -U eeprom:r:eeprom2.bin:r
```

Show the sizes and checksums with the commands for your system:

| System | Sizes | Checksums |
| --- | --- | --- |
| Windows, in PowerShell | `dir` | `Get-FileHash *.bin` |
| macOS | `ls -l` | `shasum -a 256 *.bin` |
| Linux | `ls -l` | `sha256sum *.bin` |

The backup is only good if all of this is true:

- Both `flash` files have exactly **32,768 bytes** and the same checksum.
- Both `eeprom` files have exactly **1,024 bytes** and the same checksum.
- The checksum of the `flash` files doesn't start with `2d864c0b` or `c3502047`. Those are files with only `FF` or only `00`, so there's no firmware in them.

If something is wrong, check the wires as described in [Connection problems](#connection-problems), delete the four files and read everything again. **Don't go on to the next step until you have a good backup**, because that step erases the firmware on the tester. There's only one exception: all four files have the right size, the checksums in each pair match, and the `flash` files still contain only `FF` (their checksum starts with `2d864c0b`). Then there's no firmware to save, and you can go on. Keep the `eeprom` files too, because they can still contain a calibration.

Keep these files and the four values in a safe place, also after the installation. They are only for this one tester. Then go back to the folder with the firmware:

```sh
cd ..
```

## 5. Write the firmware

Always write both files, and only those from the same ZIP or build:

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -U flash:w:ComponentTester.hex:i -U eeprom:w:ComponentTester.eep:i
```

This erases the chip, writes the files and reads them again. At the end it has to say **verified** twice, for flash and for eeprom. If it was interrupted or shows an error, run the same command again. The tester can't work with only one of the files.

## 6. Start the tester

1. Switch off the power of the tester: unplug the USBasp from the computer. If you used a separate 5 V supply, as for an AVRISP mkII, switch that off instead.
2. Disconnect all wires from the tester, also those of the separate supply, because they change the readings. Only then unplug an AVRISP mkII from the computer.
3. Connect the battery, but never together with the programmer or a separate supply. Then press TEST. After the startup screen, the tester shows "No component", or the same in Russian.

If the display stays empty or shows something else, see [Troubleshooting](troubleshooting.md#the-display-stays-empty).

The tester now uses default values. The next step depends on what was on it before:

- **The original firmware, or you don't know:** [adjust the tester](adjust.md).
- **ComponentTester+ or another build of this project:** [move your calibration](move-calibration.md) from the backup, or adjust the tester again. Don't write the whole old `eeprom1.bin` if the new firmware has another version or language. Even in the same version, build settings can change or move the data in the EEPROM. The tester rejects most incompatible backups. If you aren't sure that yours fits, adjust the tester again.

Then [measure a first part](measure.md) with a known value.

## Go back to the old firmware

This only works if your backup passed all checks in step 4. Connect the programmer as in step 3 and run this in the folder with your backup:

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -U flash:w:flash1.bin:r -U eeprom:w:eeprom1.bin:r
```

It has to say **verified** twice, too. Then do points 1 and 2 of [step 6](#6-start-the-tester) before you connect the battery.

## Connection problems

**Unplug the USBasp from the computer before you check or correct a wire.** Check VCC and GND again before you plug it in, as in step 3. With an AVRISP mkII, first read in [Another programmer](#another-programmer) how to check or change a wire, the USB port or the cable.

- **The programmer isn't found:** check the driver on Windows or the permission on Linux in [step 1](#1-install-avrdude), and try another USB port or cable.
- **The programmer is found but the chip isn't:** check all six wires and that they have good contact. With the power on, there has to be 5 V between VCC and GND. Then try a slower connection with `-B 40` instead of `-B 20`.
- **A warning that the USBasp can't set the SCK period:** its own firmware is old and ignores `-B`. If it has a jumper for a slow clock, often labelled JP3, close it.
- **Another signature:** the chip isn't an ATmega328P or the connection is unreliable. Never use `-F` to skip this check.

## Another programmer

Replace `-c usbasp -P usb -B 20` in every command with the options of your programmer. For an **AVRISP mkII** that's `-c avrispmkII -P usb -B 1.0`. It doesn't power the tester, so the tester also needs a separate 5 V supply. First do point 1 of [step 3](#3-connect-the-programmer): take the battery and the part out, make sure that nothing is connected to the tester, and find the contacts on the board. Then do this instead of points 2 to 4:

1. Keep the 5 V supply switched off.
2. Plug the AVRISP mkII into the computer. Only then connect its six signals to the tester, as [Microchip's guide](https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-42093-AVR-ISP-mkII_UserGuide.pdf#page=4) requires.
3. Connect the plus of the supply to VCC and the minus to GND. The VCC and GND wires of the programmer stay connected too.
4. Check that VCC and GND aren't swapped or connected with each other. Then switch on the supply. The tester may now start and show that the battery is low, as described in step 3. Go on with point 5 there.

If you have to check or change something later:

- **A wire:** switch off the 5 V supply before you check, correct or disconnect it. Check VCC and GND again before you switch the supply on.
- **The USB port or cable:** switch off the 5 V supply and disconnect all wires from the tester before you unplug the AVRISP mkII from the computer. Then connect everything again in the order above.

These instructions have not yet been tested with an AVRISP mkII.
