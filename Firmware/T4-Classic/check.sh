#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

# Build the default configuration from scratch, check that it fits the
# ATmega328P and run the LCD simulator. Needs AVR GCC, Node.js and npm on PATH.
# Works on a temporary copy and never starts a programmer.

set -eu

FLASH_SIZE=32768
SRAM_SIZE=2048
EEPROM_SIZE=1024
STACK_SIZE=384    # SRAM reserved for the stack

src=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
trap 'exit 1' HUP INT TERM

fail() {
  echo "Error: $*" >&2
  exit 1
}

echo "== Build"
mkdir "$tmp/build"
(cd "$src" && tar -cf - --exclude ./node_modules --exclude ./dep .) |
  (cd "$tmp/build" && tar -xf -)
cd "$tmp/build"
make clean > /dev/null
make ComponentTester.hex ComponentTester.eep > build.log 2>&1 || {
  cat build.log
  fail "build failed"
}
grep 'warning:' build.log || true
for f in ComponentTester ComponentTester.hex ComponentTester.eep; do
  [ -s "$f" ] || fail "$f is missing"
done
avr-gcc --version | head -n 1
if command -v sha256sum > /dev/null; then
  sha256sum ComponentTester.hex ComponentTester.eep
else
  shasum -a 256 ComponentTester.hex ComponentTester.eep
fi

echo "== Size"
avr-size -A ComponentTester | awk \
  -v flash=$FLASH_SIZE -v sram=$SRAM_SIZE \
  -v eeprom=$EEPROM_SIZE -v stack=$STACK_SIZE '
  $1 == ".text" || $1 == ".data" { f += $2 }
  $1 == ".data" || $1 == ".bss" || $1 == ".noinit" { s += $2 }
  $1 == ".eeprom" { e += $2 }
  END {
    printf "Flash:  %5d of %5d bytes\n", f, flash
    printf "SRAM:   %5d of %5d bytes, %d reserved for the stack\n", s, sram, stack
    printf "EEPROM: %5d of %5d bytes\n", e, eeprom
    exit !(f > 0 && e > 0 && f <= flash && s + stack <= sram && e <= eeprom)
  }' || fail "the image does not fit"

echo "== Simulator"
npm install --ignore-scripts --no-save --no-audit --no-fund avr8js@0.21.1
avr-objcopy -Iihex -Obinary ComponentTester.hex flash.bin
avr-objcopy -Iihex -Obinary ComponentTester.eep eeprom.bin
avr-nm -n ComponentTester > symbols
avr-objdump -d ComponentTester > dis
for f in r r13 r23 cap leak diode schottky reverse npn pnp dual l none; do
  node sim.cjs "$f" || fail "simulator: $f"
done
for mode in tap continuous timeout; do
  node sim.cjs r "$mode" || fail "simulator: $mode"
done

echo "All checks passed"
