---
icon: lucide/arrow-right-left
---

# Move your calibration

A new version can have other texts in the EEPROM or keep the calibration in another place, so you can't write back the whole old backup. These steps copy only the calibration. They need the backup from [Install the firmware](install.md#4-back-up-the-tester), and only work if **ComponentTester+ or another build of this project** was on the tester when you made it. After the original firmware, [adjust the tester](adjust.md) instead.

This page is only for the ZIPs and for the builds in [the table below](#1-find-both-addresses), with no other settings changed. Their calibration has **22 bytes**. With other settings it can be longer, for example 34 bytes with `R_MULTIOFFSET` and `CAP_MULTIOFFSET`, and then these steps lose it. If one of the two versions has other settings, or you don't know them, [adjust the tester](adjust.md) instead.

Nobody has tried this page on a real tester yet. Your backup doesn't change, so you can repeat the steps or adjust the tester again if something goes wrong.

## 1. Find both addresses

You need the address of the calibration in the **old** and in the **new** version. For a ZIP, it's in `NOTICE.txt`:

```text
EEPROM:   calibration at byte 743 (0x2E7)
```

If both addresses are the same, follow the steps anyway, because the tester refuses the old texts.

If you built the firmware yourself, use this table:

| Build | Address |
| --- | --- |
| English | 743 |
| English without the RCL monitor, such as the first versions | 731 |
| Russian | 807 |
| Russian, before version `9e6a9aa` | 813 |
| Both languages | 955 |
| Both languages, before version `00df39a` | 984 |

## 2. Copy the calibration

The commands are for a move from **731** to **743**. Replace these numbers with your addresses, but not the 22.

Use `eeprom1.bin` only if it passed all checks of [the backup](install.md#4-back-up-the-tester). **If a command shows an error, stop** and don't run the next one. Check the [connection](install.md#connection-problems) and start this step again.

### With AVRDUDE 7.3 or newer

`avrdude -v` shows the version. On Windows and macOS, the one from [the installation](install.md#1-install-avrdude) is new enough.

First take the calibration out of the backup. This command runs in the folder with the backup, works with a simulated chip and doesn't need the programmer:

```sh
avrdude -c dryrun -p m328p -U eeprom:w:eeprom1.bin:r -T "save eeprom 731 22 calibration.bin:r"
```

Now there's a file `calibration.bin` with 22 bytes. Connect the programmer [as before](install.md#3-connect-the-programmer), if it isn't connected any more. Then write the file to the tester and read it again:

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -T "write eeprom 743 calibration.bin:r"
avrdude -c usbasp -P usb -B 20 -p m328p -T "save eeprom 743 22 check.bin:r"
```

`calibration.bin` and `check.bin` have to have 22 bytes and the same checksum. The commands for that are the same as [for the backup](install.md#4-back-up-the-tester).

### With an older AVRDUDE on Linux

Ubuntu 24.04 and Debian 12 have version 7.1, which doesn't know these commands. There you read the new EEPROM data from the tester, copy the calibration into them and write them back. Copy all lines together. They belong to one command, which stops if something fails or a file doesn't have 1,024 bytes:

```sh
avrdude -c usbasp -P usb -B 20 -p m328p -A -U eeprom:r:new.bin:r &&
test "$(wc -c < eeprom1.bin)" -eq 1024 &&
test "$(wc -c < new.bin)" -eq 1024 &&
dd if=eeprom1.bin of=new.bin bs=1 skip=731 seek=743 count=22 conv=notrunc &&
avrdude -c usbasp -P usb -B 20 -p m328p -U eeprom:w:new.bin:r &&
echo "Calibration moved"
```

It only worked if the last line is **Calibration moved**. Never write `new.bin` on its own after an error, because the tester can't work with incomplete EEPROM data.

## 3. Check the values

Disconnect the programmer, connect the battery and turn the tester on. Open the menu and select **Adjustment** and then **Show Values**. Ri-, Ri+, C0 and R0 have to be the same as with the old version.

- **"Checksum error!"** when it starts: one of the addresses is wrong. The tester uses default values until you repeat step 2 with the right ones.
- **"EEPROM mismatch":** something else in the EEPROM was overwritten. [Write both files of the firmware](install.md#5-write-the-firmware) again and then repeat step 2.
- **Other values:** the address in the old version is wrong. Turn the tester off and repeat step 2 with the right one.
- **20.0 Ω, 22.0 Ω, 43 pF and 0.20 Ω:** these are the default values. Either the address is wrong or the old version had no calibration.
