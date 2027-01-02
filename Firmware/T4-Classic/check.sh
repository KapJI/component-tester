#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

# Build the default configuration and variants of it from scratch, check that they
# fit the ATmega328P and run the simulator and regression tests. Then
# check that broken builds are refused and that the source archive is complete.
# At the end, save the tested images and the source archive for a release.
# Needs AVR GCC, Node.js, npm, Git, zip, unzip, uv and AVRDUDE 7.3 or newer on PATH.
# An unpacked source archive has no packages and needs neither uv nor AVRDUDE.
# Works on temporary copies, uses all CPU cores and never starts a programmer.
# AVRDUDE only writes to a chip that it simulates.
#
#   sh ./check.sh [BASE]
#
# BASE is a git revision, such as origin/main. It's built the same way to
# report memory changes and to fail on new compiler warnings.
#
# The two stages can also run on their own, even on different computers:
#
#   sh ./check.sh --build FOLDER [BASE]
#   sh ./check.sh --test FOLDER [PART/PARTS]
#
# --build does everything that needs the compiler and saves the images in FOLDER,
# which must be new. --test runs the simulator and regression tests with them and
# the scripts next to this one. It needs only Node.js and npm. With 2/3, for example,
# it runs the second of three parts, so that several computers can share the work.
# The files for a release stay in FOLDER/untested-release until all tests have passed.
#
# Screens that differ from the expected ones are saved in failed-screens, and the
# files for a release in release/VERSION.

set -eu

FLASH_SIZE=32768
SRAM_SIZE=2048
EEPROM_SIZE=1024
STACK_SIZE=384    # SRAM reserved for the stack

# Node.js runs the rest of this script in a process group of its own. A process
# stays in its group when its parent is killed, so the whole group can be stopped
# when the script ends or is cancelled. Then the temporary folder is removed.
# Internal usage: check.sh --in-group TEMPORARY_FOLDER [ARGUMENT...]
[ "${1:-}" = --in-group ] || exec node -e '
  const { mkdtempSync, rmSync } = require("node:fs");
  const { spawn } = require("node:child_process");
  const { setTimeout: sleep } = require("node:timers/promises");
  const [, file, ...args] = process.argv;
  let script;
  const kill = (signal) => {
    try {
      return process.kill(-script.pid, signal);
    } catch {
      return false; // nothing is left
    }
  };
  for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"]) process.on(signal, () => kill("SIGKILL"));
  const tmp = mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "check-"));
  script = spawn("/bin/sh", [file, "--in-group", tmp, ...args], {
    detached: true,
    stdio: ["ignore", "inherit", "inherit"],
    // the compiler leaves files in TMPDIR when it is stopped
    env: { ...process.env, TMPDIR: tmp },
  });
  script.on("exit", async (code) => {
    kill("SIGKILL");
    // up to 5 s, because some containers never remove killed processes
    for (let i = 0; i < 100 && kill(0); i++) await sleep(50);
    rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
    process.exitCode = code ?? 1;
  });
' -- "$0" "$@"

fail() {
  echo "Error: $*" >&2
  exit 1
}

tmp=$2
shift 2
stage=all
part=1 parts=1
case ${1:-} in
  --build | --test)
    stage=${1#--}
    [ -n "${2:-}" ] || fail "--$stage needs a folder"
    case $2 in
      /*) folder=$2 ;;
      *) folder=$PWD/$2 ;;
    esac
    shift 2 ;;
  -*) fail "unknown option $1" ;;
esac
if [ $stage = test ] && [ $# = 1 ]; then
  case $1 in
    [1-9]/[1-9]) part=${1%/*} parts=${1#*/} ;;
    *) fail "$1 isn't a part such as 2/3" ;;
  esac
  [ "$part" -le "$parts" ] || fail "there is no part $1"
  shift
fi
[ $# = 0 ] || { [ $# = 1 ] && [ $stage != test ]; } || fail "too many arguments"
base=${1:-}
src=$(cd "$(dirname "$0")" && pwd)
screens=$src/failed-screens
packages=$tmp/packages
result=$tmp/result    # what the build stage hands over
images=$result/images
[ $stage != test ] || images=$folder/images
[ $stage != build ] || [ ! -e "$folder" ] || fail "$folder already exists"

cores=$(getconf _NPROCESSORS_ONLN 2> /dev/null || true)
case $cores in
  '' | 0* | *[!0-9]*) cores=1 ;;
esac

# Add a function to the tasks of the next run. The arguments can't have spaces.
# usage: queue FUNCTION [ARGUMENT...]
: > "$tmp/tasks"
queue() {
  echo "$*" >> "$tmp/tasks"
}

# Add a test, but only if it's in the part to run. The tests take turns, so every
# one is in exactly one part and all parts take about the same time.
# usage: queue_test FUNCTION [ARGUMENT...]
tests=0
queue_test() {
  tests=$((tests + 1))
  [ $(((tests - part) % parts)) != 0 ] || queue "$@"
}

# Do the tasks that no other worker has taken.
work() {
  n=0
  while read -r task; do
    n=$((n + 1))
    out=$tmp/task$n
    mkdir "$out" 2> /dev/null || continue
    # in the background, so that "set -e" applies to it
    ($task; : > "$out/ok") < /dev/null > "$out/log" 2>&1 &
    wait $! || true
  done < "$tmp/tasks"
}

# Run the tasks on all CPU cores, show their output in the usual order and fail
# if one of them has failed or was killed.
shown=0
run() {
  workers=0
  while [ $workers -lt "$cores" ]; do
    workers=$((workers + 1))
    work &
  done
  wait
  n=0
  : > "$tmp/failed"
  while read -r task; do
    n=$((n + 1))
    [ $n -gt $shown ] || continue
    shown=$n
    out=$tmp/task$n
    [ ! -e "$out/log" ] || cat "$out/log"
    if [ -n "${GITHUB_STEP_SUMMARY:-}" ] && [ -e "$out/summary" ]; then
      cat "$out/summary" >> "$GITHUB_STEP_SUMMARY"
    fi
    [ -e "$out/ok" ] || echo "Failed: $task" >> "$tmp/failed"
  done < "$tmp/tasks"
  [ ! -s "$tmp/failed" ] || {
    cat "$tmp/failed" >&2
    exit 1
  }
}

# Build the sources in the current folder with some options of config.h enabled,
# or disabled if they start with "!". NAME=VALUE changes the value of an option.
# usage: compile [OPTION...]
in_base=
compile() {
  make clean > /dev/null
  for option in "$@"; do
    case $option in
      !*) option=${option#!} line="//#define $option" ;;
      *=*) line="#define ${option%%=*} ${option#*=}" option="${option%%=*}[[:space:]]*[0-9]*" ;;
      *) line="#define $option" ;;
    esac
    LC_ALL=C sed "s@^/*#define $option\([[:space:]]\)@$line\1@" config.h > config.new
    mv config.new config.h
    LC_ALL=C grep -q "^$line[[:space:]]" config.h || {
      # the base doesn't have an option that's new, so it's off there
      case $in_base$line in base//*) continue ;; esac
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

# usage: copy NEW_FOLDER
copy() {
  mkdir "$1"
  (cd "$src" && tar -cf - --exclude ./node_modules --exclude ./dep --exclude ./release .) |
    (cd "$1" && tar -xf -)
}

# Build a copy, check the size and compare it with the base. The images and what
# else the tests need are saved in a folder of their own.
# The base has to build too, except for configurations its check.sh doesn't have.
# usage: check_build NAME [OPTION...]
check_build() {
  name=$1
  shift
  echo "== Build: $name"
  copy "$tmp/$name"
  cp "$tmp/NOTICE.txt" "$tmp/$name/"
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
    if (cd "$tmp/$name-base" && in_base=base && compile "$@"); then
      old=$tmp/$name-base/sizes
    elif [ "$name" = default ] ||
      grep -qs "^ *build $name\( \|\$\)" "$tmp/$name-base/check.sh"; then
      cat "$tmp/$name-base/build.log"
      fail "the base doesn't build: $name"
    else
      echo "New configuration, not compared: the base doesn't build it."
    fi
  fi
  report "$name" "$old" | tee "$out/summary"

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

  save_images "$name"
}

# Save the images of the current folder and what else the tests need from it.
# usage: save_images NAME
save_images() {
  name=$1
  mkdir "$images/$name"
  avr-objcopy -Iihex -Obinary ComponentTester.hex "$images/$name/flash.bin"
  avr-objcopy -Iihex -Obinary ComponentTester.eep "$images/$name/eeprom.bin"
  avr-nm -n ComponentTester > "$images/$name/symbols"
  avr-objdump -d ComponentTester > "$images/$name/dis"
  cp config.h build-version.inc "$images/$name"
}

# usage: build NAME [OPTION...]
build() {
  queue check_build "$@"
}

# A language accepts only these menu fonts, the others are refused. The preprocessor
# finds that out, so this compiles nothing.
# usage: menu_fonts LANGUAGE FONT...
menu_fonts() {
  language=$1
  shift
  cd "$tmp/fonts"
  for font in "$@"; do
    grep -qx "$font" fonts || fail "no menu font $font in config_328.h"
  done
  for font in $(cat fonts); do
    accepted=no expected=no
    if avr-gcc -mmcu=atmega328 -Os -I. -Ibitmaps -DF_CPU=8000000UL "-DUI_$language" \
      "-DFONT_$font" -E ST7565R.c > /dev/null 2> "$out/errors"; then accepted=yes; fi
    case " $* " in *" $font "*) expected=yes ;; esac
    [ $accepted = $expected ] || {
      cat "$out/errors"
      fail "UI_$language with FONT_$font: accepted is $accepted instead of $expected"
    }
    # not for another reason
    [ $accepted = yes ] || grep -q -e '#error <<< Select .*8[xX]8' -e '#error <<< FONT_8X8_T4' "$out/errors" || {
      cat "$out/errors"
      fail "no message about the font: UI_$language with FONT_$font"
    }
  done
  echo "Menu fonts for UI_$language: $*"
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

# usage: hashes FILE...
hashes() {
  if command -v sha256sum > /dev/null; then
    sha256sum "$@"
  else
    shasum -a 256 "$@"
  fi
}

board="LCR-T4 with ATmega328P, 8 MHz crystal and ST7565R display with data on PD3"

# Put the images of a build into a ZIP, with the guide, notice and licenses.
# README.html is the first page to open.
# The dates are those of the commit and the permissions are always the same, so the
# same commit gives the same ZIP.
# usage: package BUILD CODE LANGUAGE
package() {
  name=ComponentTester+-$version-LCR-T4-328P-8MHz-PD3-$2
  dir=$packages/$name
  mkdir "$dir"
  cp "$tmp/$1/ComponentTester.hex" "$tmp/$1/ComponentTester.eep" \
    "$src/EUPL-v1.2.txt" "$src/OFL-1.1.txt" "$dir"
  cp -R "$tmp/docs/offline" "$dir/guide"
  (cd "$tmp/docs" && uv run -q --locked python readme.py "$dir" "$version" "$board" "$3") ||
    fail "no README.html: $1"
  # the profiles are stored back to back, and the symbols are sorted by address
  profiles=$(sed -n 's/^0081\(....\) . NV_Adjust_[12]$/\1/p' "$images/$1/symbols" | head -n 1)
  [ -n "$profiles" ] || fail "no address of the calibration: $1"
  {
    cat "$tmp/default/NOTICE.txt"
    echo
    echo "Board:    $board"
    echo "Language: $3"
    echo "EEPROM:   calibration at byte $(printf '%d (0x%X)' "0x$profiles" "0x$profiles")"
    echo "Compiler: $(avr-gcc --version | head -n 1)"
    echo
    echo "ComponentTester.hex and ComponentTester.eep belong together. The second one has"
    echo "the texts and replaces your calibration with default values. Check your board and"
    echo "back up its flash and EEPROM before you write them. To see how, extract the whole"
    echo "ZIP and open README.html in your browser. The steps are also directly in"
    echo "guide/en/install.html."
    echo
    echo "The guide for the newest version is on https://component-tester.pages.dev/en/"
    echo
    echo "SHA-256:"
    (cd "$dir" && hashes ComponentTester.hex ComponentTester.eep)
  } > "$dir/NOTICE.txt"
  (
    export TZ=UTC LC_ALL=C
    cd "$packages"
    find "$name" -type f | sort > files
    date=$(git -C "$src" log -1 --format=%cd --date=format-local:%Y%m%d%H%M.%S)
    find "$name" -type f -exec chmod 644 {} + -exec touch -t "$date" {} +
    zip -q -X "$name.zip" -@ < files
    rm files
  )
}

# Write a package with the options of the installation guide and compare the whole
# chip with the images for the simulator. AVRDUDE only compares it with the files,
# so it also accepts files with missing data. The programmer is always "dryrun",
# which simulates the chip and opens no port. -N ignores the settings of the user.
# usage: write_package FOLDER BUILD
write_options='-p m328p -U flash:w:ComponentTester.hex:i -U eeprom:w:ComponentTester.eep:i'
write_package() {
  (cd "$1" && avrdude -N -c dryrun $write_options -A \
    -U "flash:r:$tmp/flash.bin:r" -U "eeprom:r:$tmp/eeprom.bin:r") > "$tmp/avrdude.log" 2>&1 || {
    cat "$tmp/avrdude.log"
    fail "AVRDUDE can't write the package: $2"
  }
  for memory in "flash $FLASH_SIZE" "eeprom $EEPROM_SIZE"; do
    size=${memory#* } memory=${memory% *}
    # the rest of the chip is erased
    { cat "$images/$2/$memory.bin"; head -c "$size" /dev/zero | LC_ALL=C tr '\0' '\377'; } |
      head -c "$size" | cmp - "$tmp/$memory.bin" || fail "the package writes another $memory: $2"
  done
}

# Language that sim.cjs and test.cjs expect. Without it, they use the one of the
# firmware, and the russian checks would pass with an English build. "-ru" behind
# the name of a build with both languages selects Russian.
# usage: language BUILD
language() {
  case $1 in
    russian* | *-ru) echo ru ;;
    *) echo en ;;
  esac
}

# what the tests need from each build
inputs='flash.bin eeprom.bin symbols dis config.h build-version.inc'

# Stop if one of these files is missing.
# usage: needs BUILD...
needs() {
  for build in "$@"; do
    for f in $inputs; do
      [ -s "$images/${build%-ru}/$f" ] || fail "no $f of the build ${build%-ru} in $images"
    done
  done
}

# Show a fixture in the simulator.
# usage: fixture BUILD FIXTURE [MODE]
fixture() {
  name=$1 mode=${3:-card}
  echo "== Simulator: $name, $2, $mode"
  # it writes the screens to the current folder
  dir=$tmp/screens/$name-$2-$mode
  mkdir "$dir"
  cd "$dir"
  # only these, or it would write through a link to another file with that name
  for f in $inputs; do ln -s "$images/${name%-ru}/$f" .; done
  T4_LANGUAGE=$(language "$name") node "$tmp/sources/sim.cjs" "$2" "$mode" || {
    # it stops at the first screen that differs, which is the newest file
    for screen in $(ls -t ./*.pgm 2> /dev/null | head -n 1); do
      mkdir -p "$screens"
      cp "$screen" "$screens/$name-$2-$mode-${screen#./}"
      echo "Saved $screens/$name-$2-$mode-${screen#./}"
    done
    fail "simulator: $name, $2, $mode"
  }
}

# "monitor-NAME" shows a fixture in the RCL monitor. "drained-NAME" shows its
# result until the battery is low. "battery-NAME" checks only
# the probing screens, "adjust" the adjustment, "low" the message about a low
# battery and "erased" only the one about the EEPROM data. "damaged" does it
# with one wrong bit and TEST held, and "defaults" holds TEST with the right
# data. "tap", "menu", "hold", "continuous" and "timeout" are ways to go on
# after a result, also as "tap-NAME" for the result of a fixture. "language" changes the language in the menu,
# and "profiles" adjusts, saves and loads there with the simulated button, "profiles-continuous" in continuous mode. "pwm", "ir", "opto",
# "selftest" and "esr-tool" start these tools.
# usage: fixtures BUILD FIXTURE...
fixtures() {
  name=$1
  shift
  needs "$name"
  for f in "$@"; do
    case $f in
      monitor-*) queue_test fixture "$name" "${f#monitor-}" monitor ;;
      drained-* | tap-* | menu-* | hold-* | continuous-*) queue_test fixture "$name" "${f#*-}" "${f%%-*}" ;;
      battery-* | adjust | profiles* | low | erased | damaged | defaults | tap | menu | hold | continuous | timeout | language | esr-tool | pwm | ir | opto | selftest)
        queue_test fixture "$name" r "$f" ;;
      *) queue_test fixture "$name" "$f" ;;
    esac
  done
}

install() {
  cd "$tmp"
  npm install --ignore-scripts --no-save --no-audit --no-fund --prefix "$tmp" avr8js@0.21.1
}

# Turn a potentiometer in the simulator, or do something else with it.
# usage: adjustment BUILD SCENARIO
adjustment() {
  echo "== Live adjustment: $1, $2"
  node "$tmp/sources/live.cjs" "$images/$1" "$2" || fail "live adjustment: $1, $2"
}

# usage: adjustments BUILD SCENARIO...
adjustments() {
  name=$1
  shift
  needs "$name"
  for f in "$@"; do queue_test adjustment "$name" "$f"; done
}

# usage: regression BUILD [OTHER_BUILD...]
regression() {
  echo "== Regression tests: $1"
  name=$1
  for build in "$@"; do
    set -- "$@" "$images/${build%-ru}"
    shift
  done
  T4_LANGUAGE=$(language "$name") node --test-reporter=spec "$tmp/sources/test.cjs" "$@" ||
    fail "regression tests: $name"
}

# usage: regressions BUILD [OTHER_BUILD...]
regressions() {
  needs "$@"
  queue_test regression "$@"
}

# Run the simulator and regression tests with the images of all builds, or one part
# of these tests.
run_tests() {
  copy "$tmp/sources"
  mkdir "$tmp/screens"

  pots='pot pot1 pot3 pot-wide pot-round pot-low pot-delta pot-twice pot-zero'
  examples="r r13 r23 cap glyph unit ecap esr leak loss diode schottky wide prefix label reverse dual l none
    $pots
    npn pnp npnd clamp nmos pmos depl idss jfet jfet-diode vth igbt scr triac put ujt discharge battery residual
    monitor-r monitor-l monitor-cap monitor-none monitor-battery adjust pwm ir opto selftest low"
  fixtures default $examples drained-r drained-cap drained-none erased damaged defaults tap menu hold continuous timeout profiles profiles-continuous \
    tap-none menu-none hold-none continuous-none
  fixtures long-label none
  fixtures loss cap leak scr loss loss-only discharge battery adjust
  fixtures combined scr loss loss-only \
    monitor-r monitor-l monitor-cap monitor-none monitor-battery adjust
  fixtures no-battery battery-none battery
  fixtures battery-symbol battery-voltage battery-external low drained-r continuous-none
  fixtures battery-last none battery battery-none low drained-r continuous-none
  # all screens with a decimal point, except those of other options
  decimals="r cap glyph unit ecap esr leak loss discharge wide l $pots nmos pmos vth
    monitor-l monitor-cap adjust pwm opto low"
  fixtures comma $decimals
  fixtures norm norm
  values="r cap ecap esr l pot pot1 pot-wide diode dual nmos pmos battery monitor-l low"
  fixtures rounded $values
  fixtures compact $values
  fixtures serial r $pots battery
  fixtures classic adjust selftest
  fixtures russian $examples profiles erased damaged tap-none menu-none hold-none continuous-none
  fixtures russian-loss cap leak scr loss loss-only discharge battery adjust
  fixtures russian-comma $decimals
  fixtures russian-combined scr loss loss-only \
    monitor-r monitor-l monitor-cap monitor-none monitor-battery adjust
  # the same screens as with one language, only those with translated texts
  translated="r l $pots cap leak diode schottky dual none jfet scr triac discharge battery
    monitor-r monitor-none monitor-battery adjust low menu language"
  fixtures both $translated profiles erased damaged
  fixtures both-ru $translated profiles drained-r drained-cap drained-none damaged
  fixtures both-combined $translated loss-only continuous-none
  fixtures both-combined-ru $examples loss-only language continuous-none
  fixtures both-esr none esr-tool language
  fixtures both-esr-ru none esr-tool language

  adjustments default up down end high low still first third fast jump shake \
    removed open replaced triangle charged error error-end tap menu hold \
    tap-end tap-end-late menu-end menu-end-late menu-end-long hold-end battery
  adjustments no-battery still
  adjustments battery-last still battery
  adjustments comma up
  adjustments combined up low
  adjustments russian down
  adjustments both still

  # this one also compares the EEPROM data of all builds with each other
  regressions default pairs classic combined loss battery-symbol battery-last no-battery serial norm comma rounded compact \
    russian russian-loss russian-comma russian-combined both both-combined both-esr
  regressions pairs default classic
  regressions loss
  regressions combined default pairs
  regressions norm pairs default classic
  regressions comma pairs classic
  regressions rounded combined
  regressions compact combined
  regressions russian pairs default classic russian-combined both both-combined
  regressions russian-loss pairs default russian
  regressions russian-combined russian combined
  regressions both both-combined default russian
  regressions both-ru both-combined default russian
  regressions both-combined-ru both combined russian-combined
  run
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
[ $stage = test ] || avr-gcc --version | head -n 1
node=$(node --version)
echo "Node.js $node"
wanted=$(cat "$src/.node-version")
case $node in
  "v$wanted".*) ;;
  *) echo "Warning: GitHub Actions uses Node.js $wanted" ;;
esac
if [ $stage = test ]; then
  queue install
  run
  run_tests
  echo "All tests passed (part $part of $parts, $(((tests - part) / parts + 1)) of $tests tests)"
  exit
fi

for tool in git zip unzip; do
  command -v $tool > /dev/null || fail "$tool is missing"
done

node "$src/symbols.cjs" --check
sh "$src/notice.sh" > "$tmp/NOTICE.txt"

if [ -n "$base" ]; then
  git -C "$src" archive "$base" . > "$tmp/base.tar" || fail "no revision $base"
fi
mkdir "$result" "$images"
[ $stage = build ] || queue install
build default
# all measurement options: per-pair offsets, voltage loss and the RCL monitor
build combined R_MULTIOFFSET CAP_MULTIOFFSET SW_C_VLOSS
build pairs R_MULTIOFFSET CAP_MULTIOFFSET !SW_MONITOR_RCL
build loss SW_C_VLOSS !SW_MONITOR_RCL
# EEPROM layout of the first Classic image, which the other screens don't change
build classic !SW_MONITOR_RCL UI_TEST_PAGEMODE
build no-battery BAT_NONE !BAT_DIVIDER
build battery-symbol UI_BATTERY BAT_EXT_UNMONITORED CYCLE_MAX=0
build battery-last UI_BATTERY_LASTLINE CYCLE_MAX=255
build comma UI_COMMA UI_QUESTION_MARK    # also symbols that aren't packed
build norm SW_R_E24_5_T !SW_MONITOR_RCL
# the other digits for the large values
build rounded !UI_TERMINUS_VALUES UI_ROUNDED_VALUES
build compact !UI_TERMINUS_VALUES UI_COMPACT_VALUES
# output and commands on the serial interface need the space of some tools
build serial UI_SERIAL_COPY UI_SERIAL_COMMANDS SERIAL_BITBANG SERIAL_RW !SW_IR_RECEIVER !SW_OPTO_COUPLER
build russian !UI_ENGLISH UI_RUSSIAN
build russian-loss !UI_ENGLISH UI_RUSSIAN SW_C_VLOSS !SW_MONITOR_RCL
build russian-comma !UI_ENGLISH UI_RUSSIAN UI_COMMA
# the largest build with one language, too large with the live adjustment
build russian-combined !UI_ENGLISH UI_RUSSIAN R_MULTIOFFSET CAP_MULTIOFFSET SW_C_VLOSS !UI_LIVE_DIVIDER
# too large with the live adjustment and centered texts
build both !UI_ENGLISH UI_ENGLISH_RUSSIAN !UI_CENTER_ALIGN
# too large with the font of the large values, so the tests cover the other one too
build both-combined !UI_ENGLISH UI_ENGLISH_RUSSIAN R_MULTIOFFSET CAP_MULTIOFFSET SW_C_VLOSS !UI_TERMINUS_VALUES !UI_LIVE_DIVIDER
# other settings that show texts it stores only once
build both-esr !UI_ENGLISH UI_ENGLISH_RUSSIAN SW_ESR_TOOL !UI_CENTER_ALIGN !UI_LIVE_DIVIDER
# the language and the menu font come from the command line of the compiler
copy "$tmp/fonts"
(
  cd "$tmp/fonts"
  : > build-version.inc
  LC_ALL=C sed 's@^#define UI_ENGLISH[[:space:]]*$@//&@' "$src/config.h" > config.h
  LC_ALL=C sed 's@^#define FONT_@//&@' "$src/config_328.h" > config_328.h
  LC_ALL=C sed -n '/^#define LCD_ST7565R/,/SYMBOLS_/s@^/*#define FONT_\([A-Z0-9_]*\).*@\1@p' config_328.h > fonts
)
cyrillic='8X8_WIN1251_VF 8X8ALT_WIN1251_VF 8X8T_WIN1251_VF'
queue menu_fonts ENGLISH 8X8_T4_BOLD 8X8_T4 8X8_VF 8X8_ISO8859_2_VF $cyrillic
for language in RUSSIAN RUSSIAN_2 ENGLISH_RUSSIAN; do
  queue menu_fonts $language 8X8_T4_BOLD $cyrillic
done
queue menu_fonts GERMAN 8X8_VF 8X8_ISO8859_2_VF
queue menu_fonts CZECH_2 8X8_ISO8859_2_VF
queue menu_fonts POLISH_2 8X8_ISO8859_2_VF
# these texts are ASCII, and no font has all letters of Danish
for language in BRAZILIAN CZECH DANISH FRENCH ITALIAN POLISH ROMANIAN SPANISH; do
  queue menu_fonts $language 8X8_VF 8X8_ISO8859_2_VF $cyrillic
done
run
(cd "$tmp/default" && hashes ComponentTester.hex ComponentTester.eep)

# an unpacked source archive keeps its own notice, but has no commit to release
version=
mkdir "$packages"
if git -C "$src" ls-files --error-unmatch notice.sh > /dev/null 2>&1; then
  version=$(sh "$tmp/default/notice.sh" --version)
  echo "== Packages: $version"
  command -v uv > /dev/null || fail "uv is missing"
  # older versions don't know -N and only show their options, without an error
  avrdude -N -c dryrun -p m328p 2>&1 | grep -q "vrdude done" ||
    fail "AVRDUDE 7.3 or newer is missing or doesn't work"
  root=$(git -C "$src" rev-parse --show-toplevel)
  case $version in
    *-dev-*) ;;
    *) if git -C "$root" grep -n -e "no release to download yet" \
         -e "для скачивания пока нет" HEAD -- "README*.md" docs; then
         fail "these pages say that there's no release"
       fi ;;
  esac
  # the guide of the commit, also if there are changes that aren't in Git
  mkdir "$tmp/docs"
  git -C "$root" archive HEAD:docs > "$tmp/docs.tar"
  tar -xf "$tmp/docs.tar" -C "$tmp/docs"
  "$tmp/docs/build.sh" --offline "$version" > "$tmp/docs.log" 2>&1 || {
    cat "$tmp/docs.log"
    fail "the guide does not build"
  }
  (cd "$tmp/docs" && uv run -q --locked python -m unittest \
    test_offline.py test_languages.py) || fail "the tests of the guide fail"
  package default en English
  package russian ru Russian
fi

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
# The archive has a folder with the name of this one. With Git, it has only files
# that are tracked.
mkdir "$tmp/source"
if [ -n "$version" ]; then
  mkdir "$tmp/source/T4-Classic" "$tmp/source/T4-Classic/dep"
  (cd "$src" && git ls-files > "$tmp/tracked" && tar -cf - -T "$tmp/tracked") |
    (cd "$tmp/source/T4-Classic" && tar -xf -)
else
  copy "$tmp/source/T4-Classic"
fi
cp "$tmp/default/NOTICE.txt" "$tmp/source/T4-Classic"
cd "$tmp/source/T4-Classic"
make dist > /dev/null
[ -z "$version" ] || cp ./*.tgz "$packages/ComponentTester+-$version-source.tgz"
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
for f in .gitattributes .gitignore .node-version NOTICE.txt OFL-1.1.txt check.sh live.cjs notice.sh sim.cjs symbols.cjs test.cjs; do
  [ -s "$f" ] || fail "$f is not in the archive"
done
sh ./notice.sh | cmp - NOTICE.txt || fail "the archive doesn't keep its notice"
compile !UI_ENGLISH UI_RUSSIAN || {
  cat build.log
  fail "the archive does not build in Russian"
}
for f in ComponentTester.hex ComponentTester.eep; do
  cmp "$f" "$tmp/russian/$f" || fail "the archive builds another Russian $f"
done

echo "== Versions"
# without the settings of the user, such as signing
git_test() {
  git -c user.name=Test -c user.email=test@example.com -c commit.gpgsign=false \
    -c tag.gpgsign=false -c core.excludesFile= "$@"
}
# usage: version EXPECTED LABEL
version() {
  [ "$(sh ./notice.sh --version)" = "$1" ] || fail "version $(sh ./notice.sh --version) instead of $1"
  make build-version.inc
  grep -Fxq "#define T4_BUILD_LABEL \"$2\"" build-version.inc || fail "expected $2 on startup"
}
# usage: snapshot VALUE    in place of the commit that Git writes into archives
snapshot() {
  sed "s/^snapshot='.*/snapshot='$1'/" notice.sh > notice.new
  cat notice.new > notice.sh    # keeps the mode
  rm notice.new
  grep -Fxq "snapshot='$1'" notice.sh || fail "no line for the commit in notice.sh"
}
placeholder='$Format:%H$'
mkdir "$tmp/versions"
cd "$tmp/versions"
cp "$src/notice.sh" "$src/T4.inc" "$src/Makefile" "$src/.gitignore" .
echo ignored.h >> .gitignore
release=$(sed -n 's/^release=//p' notice.sh)
commit=0123456789abcdef0123456789abcdef01234567
for value in '' "$placeholder" 0123456 "${commit}0" "${commit%67}G7" 'a b'; do
  snapshot "$value"
  version "$release-dev-unknown" "LCR-T4 unknown"
done
snapshot $commit
version "$release-dev-0123456" "LCR-T4 0123456"
for text in "Commit:   $commit " "/tree/$commit/" "/commits/$commit/"; do
  sh ./notice.sh | grep -Fq "$text" || fail "no $text in the notice"
done
# the notice of an archive comes first
printf 'Version:  %s\nCommit:   fedcba9 with local changes\n' "$release-modified" > NOTICE.txt
version "$release-modified" "LCR-T4 fedcba9*"
# up to 15 characters, with the board name if it fits too
for label in 'LCR-T4 v0.10.10' v10.10.10 v0.1.0-platform; do
  echo "Version: ${label#* }" > NOTICE.txt
  version "${label#* }" "$label"
done
for label in v0.1.0-platforms 'v0.1.0-rc"'; do
  echo "Version: $label" > NOTICE.txt
  if make build-version.inc > /dev/null 2>&1; then fail "accepted invalid startup label $label"; fi
done
rm NOTICE.txt
git_test init -q
git_test add .
version "$release-dev-0123456" "LCR-T4 0123456"    # nothing committed yet
git_test commit -q -m Test
short=$(git rev-parse HEAD | cut -c1-7)
git_test tag v9.9.9
git_test tag "${release}0"
version "$release-dev-$short" "LCR-T4 $short"
for tag in "$release-rc.2" "$release-rc.10" "$release-beta.3"; do git_test tag "$tag"; done
version "$release-rc.10" "$release-rc.10"
git_test tag "$release"
label=$release
[ ${#label} -gt 8 ] || label=$(printf 'LCR-T4 %7s' "$label")
version "$release" "$label"
for f in ignored.h local-test.h; do
  : > $f
  version "$release-modified" "LCR-T4 $short*"
  mv $f "$tmp"
done
echo >> T4.inc
version "$release-modified" "LCR-T4 $short*"
# The simulator checks that the longest label with a wide letter at its end leaves both
# edges free. Only the file with the label is compiled again.
cp -Rp "$tmp/default" "$tmp/long-label"
cd "$tmp/long-label"
echo "Version: v0.1.0-platform" > NOTICE.txt
make ComponentTester.hex ComponentTester.eep > build.log 2>&1 || {
  cat build.log
  fail "no build with a long label"
}
save_images long-label

echo "== Source ZIP"
# GitHub creates its source ZIPs with "git archive". Commit the current files in
# a new repository, so that this also works with changes and without Git here.
mkdir "$tmp/checkout" "$tmp/checkout/Firmware" "$tmp/unzipped"
copy "$tmp/checkout/Firmware/T4-Classic"
cd "$tmp/checkout/Firmware/T4-Classic"
snapshot "$placeholder"
cd "$tmp/checkout"
git_test init -q
git_test add .
git_test commit -q -m Test
commit=$(git rev-parse HEAD)
label="LCR-T4 $(echo "$commit" | cut -c1-7)"
git archive --format=zip --prefix=component-tester-main/ HEAD > "$tmp/source.zip"
git_test tag "$release"
git archive --format=zip --prefix=tag/ "$release" > "$tmp/tag.zip"
git_test tag -d "$release" > /dev/null
# usage: build_label FOLDER    build there and check the label
build_label() {
  cd "$1/Firmware/T4-Classic"
  [ "$(sh ./notice.sh --splash)" = "$label" ] || fail "$(sh ./notice.sh --splash) instead of $label"
  # a new file in the folder would count as a change
  make ComponentTester.hex ComponentTester.eep > "$tmp/zip.log" 2>&1 || {
    cat "$tmp/zip.log"
    fail "no build in $1"
  }
  grep -Fxq "#define T4_BUILD_LABEL \"$label\"" build-version.inc || fail "expected $label on startup"
}
(rm -f "$tmp/checkout/Firmware/T4-Classic/NOTICE.txt"; build_label "$tmp/checkout")
unzip -q "$tmp/source.zip" -d "$tmp/unzipped"
unzip -q "$tmp/tag.zip" -d "$tmp/unzipped"
mv "$tmp/unzipped/component-tester-main" "$tmp/unzipped/renamed"
# the tag has the same commit, so the ZIP doesn't show that it's a release
cmp "$tmp/unzipped/renamed/Firmware/T4-Classic/notice.sh" \
  "$tmp/unzipped/tag/Firmware/T4-Classic/notice.sh" || fail "the ZIP of a tag has another commit"
# some programs lose the permissions of the files in a ZIP
find "$tmp/unzipped/renamed" -type f -exec chmod a-x {} +
(
  # like a computer without Git
  mkdir "$tmp/no-git"
  printf '#!/bin/sh\nexit 127\n' > "$tmp/no-git/git"
  chmod +x "$tmp/no-git/git"
  export PATH="$tmp/no-git:$PATH"
  build_label "$tmp/unzipped/renamed"
  for f in ComponentTester.hex ComponentTester.eep; do
    cmp "$f" "$tmp/checkout/Firmware/T4-Classic/$f" || fail "the ZIP builds another $f"
  done
  sh ./notice.sh | grep -Fq "Commit:   $commit " || fail "not the full commit in the notice"
  # the project's own archive made from it
  sh ./notice.sh > "$tmp/zip-notice"
  make dist > /dev/null
  mkdir "$tmp/zip-dist"
  tar -xzf ./*.tgz -C "$tmp/zip-dist"
  cmp "$tmp/zip-notice" "$tmp"/zip-dist/*/NOTICE.txt || fail "make dist writes another notice"
  [ "$(sh "$tmp"/zip-dist/*/notice.sh --splash)" = "$label" ] || fail "make dist changes the label"
)
echo "The ZIP builds the same images as the checkout, with $label"

echo "== Encoding of the texts"
# usage: encoding EXPECTED LINE...    LINEs replace the language in config.h
encoding() {
  expected=$1
  shift
  LC_ALL=C grep -v '^#define UI_ENGLISH[[:space:]]' "$src/config.h" > config.h
  printf '%s\n' "$@" >> config.h
  flag=$(make -n -W main.c main.o | grep -c -e '-fexec-charset=CP1251' || true)
  [ "$flag" = "$expected" ] || fail "wrong encoding of the texts with: $*"
}
mkdir "$tmp/encoding"
(cd "$tmp/default" && tar -cf - ./*.h ./*.c ./*.S ./*.inc bitmaps Makefile) | tar -xf - -C "$tmp/encoding"
cd "$tmp/encoding"
encoding 0 '#define UI_ENGLISH'
encoding 0 '#define UI_GERMAN'
encoding 0 '#define UI_GERMAN' '#if 0' '#define UI_RUSSIAN' '#endif'
for language in RUSSIAN RUSSIAN_2 ENGLISH_RUSSIAN; do
  encoding 1 "#define UI_$language"
  encoding 1 "  #  define UI_$language  /* indented */"
done
# the drivers of temperature sensors have a degree sign
encoding 1 '#define UI_RUSSIAN' '#define SW_DHTXX' '#define ONEWIRE_PROBES' \
  '#define SW_DS18B20' '#define SW_DS18S20' '#define HW_MAX6675' '#define HW_MAX31855'
make DHTxx.o OneWire.o MAX6675.o MAX31855.o > build.log 2>&1 || {
  cat build.log
  fail "the drivers of temperature sensors don't build in Russian"
}

if [ -n "$version" ]; then
  echo "== Files for a release"
  cd "$packages"
  hashes ./*.zip ./*.tgz | sed 's@\./@@' > SHA256SUMS
  unpacked="$tmp/unpacked files"
  mkdir "$unpacked"
  for f in ./*.zip; do
    unzip -q "$f" -d "$unpacked"
    if unzip -Z "$f" | grep '^[-dl][-r][-w]' | grep -v '^-rw-r--r--'; then
      fail "wrong permissions in $f"
    fi
  done
  for f in ComponentTester.hex ComponentTester.eep; do
    cmp "$unpacked"/*-en/$f "$tmp/$f" || fail "another $f in the English package"
    cmp "$unpacked"/*-ru/$f "$tmp/russian/$f" || fail "another $f in the Russian package"
  done
  for f in "$tmp"/docs/*/install.md; do
    grep -qxF "avrdude -c usbasp -P usb -B 20 $write_options" "$f" ||
      fail "other AVRDUDE options in ${f#"$tmp/"}"
  done
  write_package "$unpacked"/*-en default
  write_package "$unpacked"/*-ru russian
  mkdir "$tmp/damaged"
  for f in "hex flash" "eep eeprom"; do
    cp "$tmp/ComponentTester.hex" "$tmp/ComponentTester.eep" "$tmp/damaged"
    sed 20d "$tmp/ComponentTester.${f% *}" > "$tmp/damaged/ComponentTester.${f% *}"
    if (write_package "$tmp/damaged" default) > "$tmp/damaged.log" 2>&1 ||
      ! grep -q "writes another ${f#* }" "$tmp/damaged.log"; then
      cat "$tmp/damaged.log"
      fail "a missing record in the ${f% *} file isn't found"
    fi
  done
  echo "AVRDUDE writes both packages to a simulated chip, and damaged ones are refused"
  printf '%s\n' ComponentTester.eep ComponentTester.hex EUPL-v1.2.txt NOTICE.txt \
    OFL-1.1.txt README.html guide > "$tmp/expected"
  for code in en ru; do
    dir=$unpacked/ComponentTester+-$version-LCR-T4-328P-8MHz-PD3-$code
    language=English
    [ $code = en ] || language=Russian
    find "$dir" ! -path "$dir" -prune | sed 's@.*/@@' | LC_ALL=C sort |
      diff "$tmp/expected" - || fail "wrong files in $dir"
    for text in "Version:  $version" "Board:    $board" "Language: $language"; do
      grep -qxF "$text" "$dir/NOTICE.txt" || fail "not in the notice: $text"
    done
    for text in "$version" "$board" "$language"; do
      grep -qF "<td>$text</td>" "$dir/README.html" || fail "not in README.html: $text"
    done
    diff -r "$tmp/docs/offline" "$dir/guide" || fail "another guide in $dir"
    (cd "$tmp/docs" && uv run -q --locked python check_offline.py "$dir") ||
      fail "wrong links in $dir"
  done
  cat SHA256SUMS
  mkdir "$result/untested-release" "$result/untested-release/$version"
  cp ./*.zip ./*.tgz SHA256SUMS "$result/untested-release/$version"
fi

if [ $stage = build ]; then
  mkdir -p "$(dirname "$folder")"
  mkdir "$folder"
  cp -R "$result/." "$folder"
  echo "All builds passed, saved in $folder for the tests"
  exit
fi

run_tests

if [ -n "$version" ]; then
  mkdir -p "$src/release/$version"
  cp "$result/untested-release/$version"/* "$src/release/$version"
  echo "Saved in $src/release/$version"
fi

echo "All checks passed"
