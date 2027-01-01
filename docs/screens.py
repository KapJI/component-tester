#!/usr/bin/env python3
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Turn screens saved by Firmware/T4-Classic/sim.cjs into the guide's pictures.

Usage: screens.py SOURCE OUTPUT, with the folder of the PGM files and that of
the PNG files. The pictures look like the LCD of the tester: every pixel becomes
a square of SCALE pixels with a faint grid, and there's some empty glass around
them. The same screen always gives the same file.
"""

import struct
import sys
import zlib
from pathlib import Path

WIDTH, HEIGHT, SCALE = 128, 64, 3
SIDE, TOP = 12, 9  # glass on the left and right, above and below
RADIUS = 6  # of the outer corners
SHADOW = 4  # width of the shadow along the edge
DARK, LIGHT = (19, 51, 42), (143, 226, 160)
HEADER = b"P5\n128 64\n255\n"

# picture in the guide: screen of the simulator
SCREENS = {
    "adjust-connect": "adjust-connect",
    "adjust-disconnect": "adjust-disconnect",
    "adjust-menu": "adjust-menu",
    "adjust-save": "save",
    "adjust-values": "adjust-values",
    "battery-low": "low",
    "capacitor": "ecap",
    "capacitor-film": "cap",
    "diode": "diode",
    "diode-schottky": "schottky",
    "diode-zener": "dual",
    "discharge-failed": "discharge",
    "eeprom": "erased",
    "inductor": "l",
    "ir": "ir",
    "jfet": "jfet",
    "menu": "menu",
    "monitor": "monitor-cap",
    "mosfet": "nmos",
    "none": "none",
    "npn": "npn",
    "optocoupler": "opto",
    "potentiometer": "pot",
    "probing": "probing",
    "pwm": "pwm",
    "resistor": "r",
    "startup": "boot",
    "test-inputs": "selftest-t6",
    "test-resistors": "selftest-t2",
    "triac": "triac",
}


def chunk(kind, data):
    crc = zlib.crc32(kind + data)
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", crc)


def mix(colour, other, amount):
    return tuple(round(a + (b - a) * amount) for a, b in zip(colour, other))


# the lines at the right and bottom of each square
GRID = {DARK: mix(DARK, LIGHT, 0.1), LIGHT: mix(LIGHT, DARK, 0.06)}


def depth(x, y, width, height):
    """Return how far a point is inside the rounded edge, negative outside."""
    dx = max(RADIUS - x, x - (width - RADIUS), 0)
    dy = max(RADIUS - y, y - (height - RADIUS), 0)
    if dx and dy:
        return RADIUS - (dx * dx + dy * dy) ** 0.5
    return min(x, y, width - x, height - y)


def png(pgm):
    """Return a PNG with a palette and transparent corners."""
    if not pgm.startswith(HEADER) or len(pgm) != len(HEADER) + WIDTH * HEIGHT:
        raise ValueError("not a 128 x 64 screen of the simulator")
    pixels = pgm[len(HEADER):]
    width, height = WIDTH * SCALE + 2 * SIDE, HEIGHT * SCALE + 2 * TOP
    palette = {}
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        row, line = divmod(y - TOP, SCALE)
        for x in range(width):
            column, part = divmod(x - SIDE, SCALE)
            colour = LIGHT
            if 0 <= row < HEIGHT and 0 <= column < WIDTH:
                colour = LIGHT if pixels[row * WIDTH + column] > 127 else DARK
                if SCALE - 1 in (line, part):
                    colour = GRID[colour]
            inside = depth(x + 0.5, y + 0.5, width, height)
            shade = max(0, 1 - max(0, inside) / SHADOW)
            colour = mix(colour, DARK, round(shade * 4) / 4 * 0.18)
            alpha = round(min(max(inside + 0.5, 0), 1) * 15) * 17
            rows.append(palette.setdefault((*colour, alpha), len(palette)))
    size = struct.pack(">IIBBBBB", width, height, 8, 3, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", size)
        + chunk(b"PLTE", b"".join(bytes(entry[:3]) for entry in palette))
        + chunk(b"tRNS", bytes(entry[3] for entry in palette))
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
