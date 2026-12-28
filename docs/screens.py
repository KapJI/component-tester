#!/usr/bin/env python3
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Turn screens saved by Firmware/T4-Classic/sim.cjs into the guide's pictures.

Usage: screens.py SOURCE OUTPUT, with the folder of the PGM files and that of
the PNG files. Every pixel of the LCD becomes a square of SCALE pixels.
"""

import struct
import sys
import zlib
from pathlib import Path

WIDTH, HEIGHT, SCALE = 128, 64, 4
DARK, LIGHT = (7, 39, 31), (117, 240, 153)  # like preview.png
HEADER = b"P5\n128 64\n255\n"

# picture in the guide: screen of the simulator
SCREENS = {
    "adjust-connect": "adjust-connect",
    "adjust-disconnect": "adjust-disconnect",
    "adjust-values": "adjust-values",
    "battery": "discharge",
    "capacitor": "ecap",
    "diode": "diode",
    "eeprom": "erased",
    "menu": "menu",
    "monitor": "monitor-cap",
    "mosfet": "nmos",
    "none": "none",
    "npn": "npn",
    "probing": "probing",
    "resistor": "r",
    "startup": "boot",
}


def chunk(kind, data):
    crc = zlib.crc32(kind + data)
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", crc)


def png(pgm):
    """Return a PNG with one bit per pixel and the two colours of the LCD."""
    if not pgm.startswith(HEADER) or len(pgm) != len(HEADER) + WIDTH * HEIGHT:
        raise ValueError("not a 128 x 64 screen of the simulator")
    pixels = pgm[len(HEADER):]
    rows = b""
    for y in range(HEIGHT):
        bits = "".join("01"[p > 127] * SCALE for p in pixels[y * WIDTH:(y + 1) * WIDTH])
        rows += (b"\0" + int(bits, 2).to_bytes(len(bits) // 8, "big")) * SCALE
    size = struct.pack(">IIBBBBB", WIDTH * SCALE, HEIGHT * SCALE, 1, 3, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", size)
        + chunk(b"PLTE", bytes(DARK + LIGHT))
        + chunk(b"IDAT", zlib.compress(rows, 9))
        + chunk(b"IEND", b"")
    )


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    source, output = map(Path, sys.argv[1:])
    for picture, screen in SCREENS.items():
        data = png((source / f"{screen}.pgm").read_bytes())
        (output / f"{picture}.png").write_bytes(data)


if __name__ == "__main__":
    main()
