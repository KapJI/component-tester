#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

# Build the default configuration and variants of it from scratch, check that they
# fit the ATmega328P and run the simulator and regression tests. Then
# check that broken builds are refused and that the source archive is complete.
# Needs AVR GCC, Node.js and npm on PATH.
# Works on temporary copies, uses all CPU cores and never starts a programmer.
#
#   ./check.sh [BASE]
#
# BASE is a git revision, such as origin/master. It's built the same way to
# report memory changes and to fail on new compiler warnings.
#
# Screens that differ from the expected ones are saved in failed-screens.

set -eu

FLASH_SIZE=32768
SRAM_SIZE=2048
EEPROM_SIZE=1024
STACK_SIZE=384    # SRAM reserved for the stack

base=${1:-}
src=$(cd "$(dirname "$0")" && pwd)
screens=$src/failed-screens
tmp=$(mktemp -d)
pids=    # started in the background
trap '[ -z "$pids" ] || kill $pids 2> /dev/null || true; wait; rm -rf "$tmp"' EXIT
trap 'exit 1' HUP INT TERM

fail() {
  echo "Error: $*" >&2
  exit 1
}

# Every line in this pipe is a free CPU core.
mkfifo "$tmp/cores"
exec 3<> "$tmp/cores"
for _ in $(seq "$(getconf _NPROCESSORS_ONLN)"); do echo; done >&3
started=0 shown=0

# Run a function in the background when a core is free. finish shows its output.
# usage: start FUNCTION [ARGUMENT...]
start() {
  started=$((started + 1))
  read -r _ <&3
  (
    trap 'echo >&3' EXIT
    "$@"
    : > "$tmp/$started.ok"
  ) > "$tmp/$started.log" 2>&1 &
  pids="$pids $!"
}

# Wait for everything that was started, show its output in the same order and
# fail if something failed.
finish() {
  wait
  pids=
  failed=0
  while [ $shown -lt $started ]; do
    shown=$((shown + 1))
    cat "$tmp/$shown.log"
    if [ -n "${GITHUB_STEP_SUMMARY:-}" ] && [ -e "$tmp/$shown.summary" ]; then
      cat "$tmp/$shown.summary" >> "$GITHUB_STEP_SUMMARY"
    fi
    [ -e "$tmp/$shown.ok" ] || failed=$((failed + 1))
  done
  [ $failed = 0 ] || {
    LC_ALL=C grep -h '^Error: ' "$tmp"/*.log >&2 || true
    fail "$failed failed"
  }
}

# Build the sources in the current folder with some options of config.h enabled,
# or disabled if they start with "!".
# usage: compile [OPTION...]
compile() {
  make clean > /dev/null
  for option in "$@"; do
    case $option in
      !*) option=${option#!} line="//#define $option" ;;
      *) line="#define $option" ;;
    esac
    LC_ALL=C sed "s@^/*#define $option\([[:space:]]\)@$line\1@" config.h > config.new
    mv config.new config.h
    LC_ALL=C grep -q "^$line[[:space:]]" config.h || {
      echo "no option $option" > build.log
      return 1
    }
  done
  make ComponentTester.hex ComponentTester.eep > build.log 2>&1 || return 1
  for f in ComponentTester ComponentTester.hex ComponentTester.eep; do
    [ -s "$f" ] || {
      echo "$f is missing" >> build.log
      return 1
    }
  done
  # without folders and line numbers
  LC_ALL=C grep -i 'warning:' build.log |
    LC_ALL=C sed -e 's@^[^: ]*/@@' -e 's@:[0-9][0-9:]*:@:@' |
    LC_ALL=C sort > warnings || true
  avr-size -A ComponentTester | awk '
    $1 == ".text" || $1 == ".data" { f += $2 }
    $1 == ".data" || $1 == ".bss" || $1 == ".noinit" { s += $2 }
    $1 == ".eeprom" { e += $2 }
    END { print f + 0, s + 0, e + 0 }' > sizes
}

# Build a copy, check the size and compare it with the base. The images are
# left in the folder in the formats used by the simulator.
# The base has to build too, except for configurations its check.sh doesn't have.
# usage: check_build NAME [OPTION...]
check_build() {
  name=$1
  shift
  echo "== Build: $name"
  mkdir "$tmp/$name"
  (cd "$src" && tar -cf - --exclude ./node_modules --exclude ./dep .) |
    (cd "$tmp/$name" && tar -xf -)
  cd "$tmp/$name"
  compile "$@" || {
    cat build.log
    fail "build failed: $name"
  }
  LC_ALL=C grep -i 'warning:' build.log || true

  old=/dev/null
  if [ -n "$base" ]; then
    mkdir "$tmp/$name-base"
    tar -xf "$tmp/base.tar" -C "$tmp/$name-base"
    if (cd "$tmp/$name-base" && compile "$@"); then
      old=$tmp/$name-base/sizes
    elif [ "$name" = default ] ||
      grep -qs "^build $name\( \|\$\)" "$tmp/$name-base/check.sh"; then
      cat "$tmp/$name-base/build.log"
      fail "the base doesn't build: $name"
    else
      echo "New configuration, not compared: the base doesn't build it."
    fi
  fi
  report "$name" "$old" | tee "$tmp/$started.summary"

  read -r flash sram eeprom < sizes
  [ "$flash" -gt 0 ] && [ "$eeprom" -gt 0 ] || fail "no size information: $name"
  [ "$flash" -le $FLASH_SIZE ] && [ "$eeprom" -le $EEPROM_SIZE ] &&
    [ $((sram + STACK_SIZE)) -le $SRAM_SIZE ] || fail "the image does not fit: $name"

  if [ "$old" != /dev/null ]; then
    LC_ALL=C comm -13 "$tmp/$name-base/warnings" warnings > new-warnings
    [ ! -s new-warnings ] || {
      cat new-warnings
      fail "new compiler warnings: $name"
    }
  fi

  avr-objcopy -Iihex -Obinary ComponentTester.hex flash.bin
  avr-objcopy -Iihex -Obinary ComponentTester.eep eeprom.bin
  avr-nm -n ComponentTester > symbols
  avr-objdump -d ComponentTester > dis
}

# usage: build NAME [OPTION...]
build() {
  start check_build "$@"
}

# Print a Markdown table with the used memory.
# usage: report NAME BASE_SIZES
report() {
  awk -v name="$1" -v limits="$FLASH_SIZE $((SRAM_SIZE - STACK_SIZE)) $EEPROM_SIZE" '
    FILENAME != "sizes" { split($0, old) }
    FILENAME == "sizes" { split($0, new) }
    END {
      split("Flash,Static SRAM,EEPROM", label, ",")
      split(limits, limit)
      printf "\n**Memory: %s**\n\n", name
      print "| Bytes | Used | Change | Free |"
      print "| --- | ---: | ---: | ---: |"
      for (i = 1; i <= 3; i++)
        printf "| %s | %d | %s | %d |\n", label[i], new[i],
          (1 in old) ? sprintf(new[i] == old[i] ? "%d" : "%+d", new[i] - old[i]) : "no base",
          limit[i] - new[i]
      print "\nThe stack reserve is not counted as free SRAM.\n"
    }' "$2" sizes
}

hashes() {
  if command -v sha256sum > /dev/null; then
    sha256sum ComponentTester.hex ComponentTester.eep
  else
    shasum -a 256 ComponentTester.hex ComponentTester.eep
  fi
}

# Language that sim.cjs and test.cjs expect. Without it, they use the one of the
# firmware, and the russian checks would pass with an English build.
# usage: language BUILD
language() {
  case $1 in
    russian*) echo ru ;;
    *) echo en ;;
  esac
}

# Show a fixture in the simulator.
# usage: fixture BUILD FIXTURE [MODE]
fixture() {
  name=$1 mode=${3:-card}
  echo "== Simulator: $name, $2, $mode"
  # it writes the screens to the current folder
  mkdir "$tmp/$name/$2-$mode"
  cd "$tmp/$name/$2-$mode"
  for f in config.h dis eeprom.bin flash.bin symbols; do ln -s "../$f" .; done
  T4_LANGUAGE=$(language "$name") node ../sim.cjs "$2" "$mode" || {
    # it stops at the first screen that differs, which is the newest file
    for screen in $(ls -t ./*.pgm 2> /dev/null | head -n 1); do
      mkdir -p "$screens"
      cp "$screen" "$screens/$name-$2-$mode-${screen#./}"
      echo "Saved $screens/$name-$2-$mode-${screen#./}"
    done
    fail "simulator: $name, $2, $mode"
  }
}

# "monitor-NAME" shows a fixture in the RCL monitor. "battery-NAME" checks only
# the probing screens, "adjust" the adjustment and "erased" only the message
# about the EEPROM data. "tap", "menu", "continuous" and "timeout" are ways to
# go on after a result.
# usage: fixtures BUILD FIXTURE...
fixtures() {
  name=$1
  shift
  for f in "$@"; do
    case $f in
      monitor-*) start fixture "$name" "${f#monitor-}" monitor ;;
      battery-* | adjust | erased | tap | menu | continuous | timeout)
        start fixture "$name" r "$f" ;;
      *) start fixture "$name" "$f" ;;
    esac
  done
}

install() {
  cd "$tmp"
  npm install --ignore-scripts --no-save --no-audit --no-fund --prefix "$tmp" avr8js@0.21.1
}

# usage: regression BUILD [OTHER_BUILD...]
regression() {
  echo "== Regression tests: $1"
  name=$1
  for build in "$@"; do
    set -- "$@" "$tmp/$build"
    shift
  done
  T4_LANGUAGE=$(language "$name") node --test-reporter=spec "$tmp/$name/test.cjs" "$@" ||
    fail "regression tests: $name"
}

# A programming target has to stop before the programmer starts.
# usage: refused TARGET DESCRIPTION [MAKE_ARGUMENT...]
refused() {
  target=$1
  what=$2
  shift 2
  rm -f "$tmp/avrdude-started"
  if PATH="$tmp/bin:$PATH" make "$target" "$@" > upload.log 2>&1; then
    fail "make $target accepts $what"
  fi
  [ ! -e "$tmp/avrdude-started" ] || fail "avrdude is started despite $what"
  echo "Refused: $target, $what ($(grep -m 1 'Error' upload.log))"
}

# Try it twice without cleaning up: a new build and what's left of it.
# usage: no_upload DESCRIPTION [MAKE_ARGUMENT...]
no_upload() {
  rm -f ComponentTester ComponentTester.hex ComponentTester.eep
  refused upload "$@"
  refused upload "$@"
}

# usage: starts TARGET
starts() {
  rm -f "$tmp/avrdude-started"
  PATH="$tmp/bin:$PATH" make "$1" > upload.log 2>&1 || {
    cat upload.log
    fail "make $1"
  }
  [ -e "$tmp/avrdude-started" ] || fail "make $1 doesn't start avrdude"
}

rm -f "$screens"/*.pgm
avr-gcc --version | head -n 1
node=$(node --version)
echo "Node.js $node"
wanted=$(cat "$src/.node-version")
case $node in
  "v$wanted".*) ;;
  *) echo "Warning: GitHub Actions uses Node.js $wanted" ;;
esac

node "$src/symbols.cjs" --check

if [ -n "$base" ]; then
  git -C "$src" archive "$base" . > "$tmp/base.tar" || fail "no revision $base"
fi
start install
build default
# all measurement options: per-pair offsets, voltage loss and the RCL monitor
build combined R_MULTIOFFSET CAP_MULTIOFFSET SW_C_VLOSS
build pairs R_MULTIOFFSET CAP_MULTIOFFSET !SW_MONITOR_RCL
build loss SW_C_VLOSS !SW_MONITOR_RCL
build classic !SW_MONITOR_RCL    # EEPROM layout of the first Classic image
build no-battery BAT_NONE !BAT_DIVIDER
build battery-symbol UI_BATTERY BAT_EXT_UNMONITORED
build battery-last UI_BATTERY_LASTLINE
build comma UI_COMMA UI_QUESTION_MARK    # also symbols that aren't packed
build norm SW_R_E24_5_T !SW_MONITOR_RCL
build russian !UI_ENGLISH UI_RUSSIAN
build russian-loss !UI_ENGLISH UI_RUSSIAN SW_C_VLOSS !SW_MONITOR_RCL
# the largest build
build russian-combined !UI_ENGLISH UI_RUSSIAN R_MULTIOFFSET CAP_MULTIOFFSET SW_C_VLOSS
finish
(cd "$tmp/default" && hashes)

examples='r r13 r23 cap glyph unit ecap esr leak loss diode schottky wide prefix label reverse dual l none
  npn pnp npnd clamp nmos pmos depl idss jfet symfet vth igbt scr triac put ujt discharge battery residual
  monitor-r monitor-l monitor-cap monitor-none monitor-battery adjust erased'
fixtures default $examples tap menu continuous timeout
fixtures loss cap leak scr loss loss-only discharge battery adjust
fixtures combined scr loss loss-only \
  monitor-r monitor-l monitor-cap monitor-none monitor-battery adjust
fixtures no-battery battery-none
fixtures battery-symbol battery-voltage battery-external
fixtures battery-last battery-none
fixtures comma r cap ecap adjust
fixtures norm norm
fixtures russian $examples
fixtures russian-loss cap leak scr loss loss-only discharge battery adjust
fixtures russian-combined scr loss loss-only \
  monitor-r monitor-l monitor-cap monitor-none monitor-battery adjust

start regression default pairs classic russian russian-combined
start regression pairs default classic
start regression loss
start regression combined default pairs
start regression norm pairs default classic
start regression comma pairs classic
start regression russian pairs default classic russian-combined
start regression russian-loss pairs default russian
start regression russian-combined russian combined
finish

echo "== Failing builds"
cd "$tmp/default"
cp ComponentTester.hex ComponentTester.eep "$tmp"
mkdir "$tmp/bin"
printf '#!/bin/sh\ntouch "%s"\n' "$tmp/avrdude-started" > "$tmp/bin/avrdude"
chmod +x "$tmp/bin/avrdude"
for target in upload prog_fw prog_ee; do
  starts $target
  refused $target "a flash overflow without a new build" FLASH_SIZE=30000
  refused $target "an SRAM overflow without a new build" SRAM_SIZE=1300
  refused $target "an EEPROM overflow without a new build" EEPROM_SIZE=700
done
# damaged images that are newer than the firmware have to be created again
for f in hex eep; do
  target=prog_fw
  [ $f = hex ] || target=prog_ee
  for t in $target upload; do
    for damage in '1,$d' '6,$d' 20d; do    # empty, truncated, missing record
      sed "$damage" "$tmp/ComponentTester.$f" > ComponentTester.$f
      starts "$t"
      cmp ComponentTester.$f "$tmp/ComponentTester.$f" ||
        fail "make $t uses a damaged $f file"
    done
  done
done
echo "Damaged images are created again"
no_upload "a flash overflow" FLASH_SIZE=30000
no_upload "an SRAM overflow" SRAM_SIZE=1300
no_upload "an EEPROM overflow" EEPROM_SIZE=700
cat > "$tmp/bin/avr-objcopy" << EOF
#!/bin/sh
case "\$*" in *ComponentTester.eep*)
  [ ! -e "$tmp/leave-empty" ] || : > ComponentTester.eep
  exit 1 ;;
esac
exec "$(command -v avr-objcopy)" "\$@"
EOF
chmod +x "$tmp/bin/avr-objcopy"
no_upload "a missing EEPROM image"
touch "$tmp/leave-empty"
no_upload "an empty EEPROM image after an error"

echo "== Source archive"
make dist > /dev/null
mkdir "$tmp/dist"
tar -xzf ./*.tgz -C "$tmp/dist"
cd "$tmp"/dist/*
make ComponentTester.hex ComponentTester.eep > build.log 2>&1 || {
  cat build.log
  fail "the archive does not build"
}
for f in ComponentTester.hex ComponentTester.eep; do
  cmp "$f" "$tmp/$f" || fail "the archive builds another $f"
done
for f in .node-version check.sh sim.cjs symbols.cjs test.cjs; do
  [ -s "$f" ] || fail "$f is not in the archive"
done

echo "All checks passed"
