# SPDX-License-Identifier: EUPL-1.2
# Modified by Ruslan Sayfutdinov, 2026-12-25

#
#  Makefile
#
#  (c) 2012-2025 by Markus Reschke
#  based on code from Markus Frejek and Karl-Heinz Kübbeler
#

PROJECT = ComponentTester


#
#  MCU settings
#  - Edit to match your setup!
#

# avr-gcc: MCU model
# - ATmega 328/328P        : atmega328
# - ATmega 328PB           : atmega328pb
# - ATmega 324P/324PA      : atmega324p
# - ATmega 640             : atmega640
# - ATmega 644/644P/644PA  : atmega644
# - ATmega 1280            : atmega1280
# - ATmega 1284/1284P      : atmega1284
# - ATmega 2560            : atmega2560
MCU = atmega328

# MCU freqency:
# - 8MHz  : 8
# - 16MHz : 16
# - 20MHz : 20
FREQ = 8

# oscillator type
# - internal RC oscillator      : RC
# - external full swing crystal : Crystal
# - external low power crystal  : LowPower
OSCILLATOR = Crystal

# oscillator start-up cycles
# - Crystal and LowPower could also be 1024 or 256 based on fuse settings
ifeq (${OSCILLATOR},RC)
  OSC_STARTUP = 6
endif
ifeq (${OSCILLATOR},Crystal)
  OSC_STARTUP = 16384
endif
ifeq (${OSCILLATOR},LowPower)
  OSC_STARTUP = 16384
endif


#
#  avrdude settings
#  - Edit to match your setup!
#

# avrdude: part number of MCU
# - ATmega 328    : m328
# - ATmega 328P   : m328p
# - ATmega 328PB  : m328pb
# - ATmega 324P   : m324p
# - ATmega 324PA  : m324pa
# - ATmega 640    : m640
# - ATmega 644    : m644
# - ATmega 644P   : m644p
# - ATmega 644PA  : m644p
# - ATmega 1280   : m1280
# - ATmega 1284   : m1284
# - ATmega 1284P  : m1284p
# - ATmega 2560   : m2560
PARTNO = m328p

# avrdude: ISP programmer, port and options

# Arduino as ISP
#PROGRAMMER = stk500v1
#PORT = /dev/ttyACM0
#OPTIONS = -b 19200

# Bus Pirate
#PROGRAMMER = buspirate
#PORT = /dev/bus_pirate
#OPTIONS = -B 10.0

# Diamex ALL-AVR/AVR-Prog
PROGRAMMER = avrispmkII
PORT = usb
OPTIONS = -B 1.0

# Pololu USB AVR Programmer
#PROGRAMMER = stk500v2
#PORT = /dev/ttyACM0
#OPTIONS = -B 1.0

# USBasp
#PROGRAMMER = usbasp
#PORT = usb
#OPTIONS = -B 20

# USBtinyISP
#PROGRAMMER = usbtiny
#PORT = usb
#OPTIONS = -B 5.0

# Arduino Uno bootloader via serial/USB
#PROGRAMMER = arduino
#PORT = /dev/ttyACM0
#OPTIONS = -D -b 115200

# Arduino Mega2560 bootloader via serial/USB
#PROGRAMMER = wiring
#PORT = /dev/ttyACM0
#OPTIONS = -D -b 115200


#
#  settings for special options
#

# optimize interrupt vector table (requires linux/unix environment)
#OPTIMIZE_VECTORS = yes


#
#  global settings
#

# project name
NAME = ComponentTester

# name and version based on directory name
DIST = $(notdir ${CURDIR})

# compiler flags
CC = avr-gcc
CPP = avr-g++
CFLAGS = -mmcu=${MCU} -Wall -I. -Ibitmaps
CFLAGS += -DF_CPU=${FREQ}000000UL
CFLAGS += -DOSC_STARTUP=${OSC_STARTUP}
CFLAGS += -gdwarf-2 -std=gnu99 -Os -mcall-prologues
CFLAGS += -funsigned-char -funsigned-bitfields -fpack-struct -fshort-enums
# separate sections, so that the linker can remove unused functions and variables
CFLAGS += -ffunction-sections -fdata-sections
#CFLAGS += -flto
# The Russian texts are UTF-8 in the source and Windows-1251 in the firmware.
# Other languages aren't UTF-8 yet, so their texts must not be converted.
# The compiler lists the macros that are defined after reading config.h.
MACROS = $(shell ${CC} ${CFLAGS} -E -dM config.h 2> /dev/null)
ifneq ($(filter UI_RUSSIAN UI_RUSSIAN_2 UI_ENGLISH_RUSSIAN,${MACROS}),)
  CFLAGS += -fexec-charset=CP1251
endif
CFLAGS += -MD -MP -MT $(*F).o -MF dep/$(@F).d

# linker flags
# relax: use shorter calls and jumps to save flash
# gc-sections: remove unused functions and variables
LDFLAGS = -mmcu=${MCU} -Wl,-relax -Wl,--gc-sections -Wl,-Map=${NAME}.map
ifeq (${OPTIMIZE_VECTORS},yes)
  LDFLAGS += -nostartfiles
endif
# > 128kB flash
#LDFLAGS += -Wl,-relax

# hex file flags
HEX_FLASH_FLAGS = -R .eeprom -R .fuse -R .lock -R .signature
HEX_EEPROM_FLAGS = -j .eeprom
HEX_EEPROM_FLAGS += --set-section-flags=.eeprom="alloc,load"
HEX_EEPROM_FLAGS += --change-section-lma .eeprom=0 --no-change-warnings

# header files
HEADERS = config.h config_328.h config_644.h config_1280.h
HEADERS += colors.h common.h functions.h variables.h $(wildcard var_*.h)
HEADERS += OneWire.h
HEADERS += HD44780.h ILI9163.h ILI9341.h ILI9481.h ILI9486.h ILI9488.h
HEADERS += PCD8544.h PCF8814.h SH1106.h SSD1306.h
HEADERS += ST7036.h ST7565R.h ST7735.h ST7920.h STE2007.h

# objects
# This is also the order in the firmware. A call to a function up to 4 kB away
# takes two bytes less, so files that call each other are close together. That
# saves about 600 bytes. Such a call is also one MCU cycle shorter, so cap.o has
# to be at least 4 kB behind the wait functions, which are always at the start.
# Otherwise the pulses for the ESR get another timing. test.cjs checks that.
OBJECTS_C = IR_RX.o tools_misc.o tools_signal.o display.o main.o SPI.o
OBJECTS_C += ST7565R.o user.o adjust.o pause.o cap.o probes.o ADC.o semi.o
OBJECTS_C += resistor.o inductor.o
# not used by the T4
OBJECTS_C += tools_counter.o tools_LC_Meter.o
OBJECTS_C += I2C.o serial.o commands.o OneWire.o
OBJECTS_C += IR_TX.o DHTxx.o ADS7843.o MAX6675.o MAX31855.o
OBJECTS_C += BH1750.o INA226.o
OBJECTS_C += HD44780.o ILI9163.o ILI9341.o ILI9481.o ILI9486.o ILI9488.o
OBJECTS_C += PCD8544.o PCF8814.o SH1106.o SSD1306.o
OBJECTS_C += ST7036.o ST7735.o Semi_ST7735.o ST7920.o
OBJECTS_C += STE2007.o VT100.o RD_Display.o
OBJECTS_S = wait.o
ifeq (${OPTIMIZE_VECTORS},yes)
  OBJECTS_S += gcrt1.o
endif
OBJECTS = ${OBJECTS_C} ${OBJECTS_S}


#
#  build
#

.PHONY: all size
all: ${NAME} ${NAME}.hex ${NAME}.eep ${NAME}.lss size


#
#  memory limits (in bytes)
#

ifneq ($(filter ${MCU},atmega328 atmega328pb atmega324p),)
  FLASH_SIZE = 32768
  SRAM_SIZE = 2048
  EEPROM_SIZE = 1024
endif
ifeq (${MCU},atmega640)
  FLASH_SIZE = 65536
  SRAM_SIZE = 8192
  EEPROM_SIZE = 4096
endif
ifeq (${MCU},atmega644)
  FLASH_SIZE = 65536
  SRAM_SIZE = 4096
  EEPROM_SIZE = 2048
endif
ifeq (${MCU},atmega1280)
  FLASH_SIZE = 131072
  SRAM_SIZE = 8192
  EEPROM_SIZE = 4096
endif
ifeq (${MCU},atmega1284)
  FLASH_SIZE = 131072
  SRAM_SIZE = 16384
  EEPROM_SIZE = 4096
endif
ifeq (${MCU},atmega2560)
  FLASH_SIZE = 262144
  SRAM_SIZE = 8192
  EEPROM_SIZE = 4096
endif

# SRAM reserved for the stack
STACK_SIZE = 384


#
#  link
#

# remove incomplete files, otherwise the next run would use them
.DELETE_ON_ERROR:

# check that the firmware fits
# (some toolchains link oversized images without an error)
define CHECK_SIZE
@avr-size -A ${NAME} | awk \
	  -v flash=${FLASH_SIZE} -v sram=${SRAM_SIZE} \
	  -v eeprom=${EEPROM_SIZE} -v stack=${STACK_SIZE} ' \
	  $$1 == ".text" || $$1 == ".data" { f += $$2 } \
	  $$1 == ".data" || $$1 == ".bss" || $$1 == ".noinit" { s += $$2 } \
	  $$1 == ".eeprom" { e += $$2 } \
	  END { \
	    if (f == 0) { print "Error: no size information"; bad = 1 } \
	    if (f > flash) { print "Error: flash " f " > " flash " bytes"; bad = 1 } \
	    if (s + stack > sram) { print "Error: SRAM " s " + " stack " (stack) > " sram " bytes"; bad = 1 } \
	    if (e > eeprom) { print "Error: EEPROM " e " > " eeprom " bytes"; bad = 1 } \
	    exit bad \
	  }'
endef

# size and checksum of the texts and tables in the EEPROM, for EEPROM_Mismatch()
# The adjustment values are stored behind them.
define EEPROM_CHECK
$$({ avr-nm ${NAME}; avr-objdump -s -j .eeprom ${NAME}; } | awk ' \
	  function hex(s,  i, n) { \
	    for (i = 1; i <= length(s); i++) \
	      n = n * 16 + index("0123456789abcdef", substr(s, i, 1)) - 1; \
	    return n \
	  } \
	  $$3 ~ /^NV_(Adjust|Touch)/ { \
	    a = hex($$1) % 65536; \
	    if (size == 0 || a < size) size = a \
	  } \
	  /^ 81[0-9a-f]* / { \
	    s = substr($$0, length($$1) + 3, 35); \
	    gsub(/ /, "", s); \
	    for (i = 1; i < length(s); i += 2) data[n++] = hex(substr(s, i, 2)) \
	  } \
	  END { \
	    for (i = 0; i < size; i++) sum = (sum * 33 + data[i]) % 65536; \
	    if (size > 0 && n > size) \
	      print "-Wl,--defsym=EEPROM_CheckSize=" size " -Wl,--defsym=EEPROM_CheckSum=" sum + 0 \
	  }')
endef

# link firmware
# The checksum is only known after linking. So it's linked again with it, which
# changes nothing else. Without a checksum the second time fails.
LINK = ${CC} ${LDFLAGS} ${OBJECTS} ${LIBDIRS} ${LIBS} -o ${NAME}

$(NAME): ${OBJECTS}
	${LINK} -Wl,--defsym=EEPROM_CheckSize=1 -Wl,--defsym=EEPROM_CheckSum=0
	${LINK} ${EEPROM_CHECK}
	${CHECK_SIZE}

# The hex files are always created again. So they are complete and belong to the
# same build, even if they were damaged or replaced.
.PHONY: FORCE
FORCE:

# A new commit or tag can change the label without changing a source file.
# With "sh", because some programs lose the permissions of the files in a ZIP.
ST7565R.o: build-version.inc
build-version.inc: FORCE notice.sh
	@label=$$(sh ./notice.sh --splash) && printf '#define T4_BUILD_LABEL "%s"\n' "$$label" > $@.new
	@if cmp -s $@.new $@; then rm $@.new; else mv $@.new $@; fi

# create hex file of firmware
%.hex: ${NAME} FORCE
	avr-objcopy -O ihex ${HEX_FLASH_FLAGS} $< $@

# create hex file of EEPROM data
%.eep: ${NAME} FORCE
	avr-objcopy ${HEX_EEPROM_FLAGS} -O ihex $< $@

# create dump of firmware
%.lss: ${NAME}
	avr-objdump -h -S $< > $@

# output firmware size and other info
size: ${NAME}
	@echo
#	@avr-size -C --mcu=${MCU} $<
	@avr-objdump -Pmem-usage $<


#
#  compile source files
#

# These steps make code for AVR larger. Measurements also call functions of
# user.c such as CmpValue(), so only the one that doesn't change them is off there.
main.o ST7565R.o: CFLAGS += -fno-gcse -fno-move-loop-invariants \
  -fno-tree-dominator-opts -fno-tree-loop-optimize -fno-tree-sink
main.o: CFLAGS += -fno-tree-ter -maccumulate-args
ST7565R.o: CFLAGS += -fira-algorithm=priority -fno-tree-loop-im \
  -fno-inline-small-functions
adjust.o: CFLAGS += -fno-gcse -fno-move-loop-invariants -fno-tree-sink
display.o: CFLAGS += -fno-tree-loop-optimize -fno-reorder-blocks \
  -fno-move-loop-invariants
user.o IR_RX.o: CFLAGS += -fno-tree-dominator-opts
IR_RX.o: CFLAGS += -fira-algorithm=priority -fno-cse-follow-jumps
tools_signal.o: CFLAGS += -fno-move-loop-invariants

# rule for all c-files
${OBJECTS_C}: %.o: %.c ${HEADERS} ${MAKEFILE_LIST}
	${CC} ${CFLAGS} -c ${@:.o=.c}

# rule for all S-files
${OBJECTS_S}: %.o: %.S ${HEADERS} ${MAKEFILE_LIST}
	${CC} ${CFLAGS} -c ${@:.o=.S}


# external dependencies
-include $(shell mkdir dep 2>/dev/null) $(wildcard dep/*)


#
#  special options
#

# trigger creation of gcrt1.inc
ifeq (${OPTIMIZE_VECTORS},yes)
gcrt1.S: gcrt1.inc
endif

# rule for gcrt1.inc
ifeq (${OPTIMIZE_VECTORS},yes)
gcrt1.inc: $(filter-out gcrt1.o, $(OBJECTS))
	chmod +x ./gcrt1.inc-builder
	./gcrt1.inc-builder '$(findstring -flto, ${CFLAGS})' '$^'
endif


#
#  program MCU
#

# The firmware may be older than the memory limits. So check the size again before
# starting the programmer.

# program firmware and EEPROM data
.PHONY: upload
upload: ${NAME} ${NAME}.hex ${NAME}.eep ${NAME}.lss size
	${CHECK_SIZE}
	avrdude -c ${PROGRAMMER} -P ${PORT} -p ${PARTNO} ${OPTIONS} \
	  -U flash:w:./${NAME}.hex:a -U eeprom:w:./${NAME}.eep:a

# program firmware only
.PHONY: prog_fw
prog_fw: ${NAME} ${NAME}.hex ${NAME}.lss size
	${CHECK_SIZE}
	avrdude -c ${PROGRAMMER} -P ${PORT} -p ${PARTNO} ${OPTIONS} \
	  -U flash:w:./${NAME}.hex:a

# program EEPROM data only
.PHONY: prog_ee
prog_ee: ${NAME} ${NAME}.eep ${NAME}.lss size
	${CHECK_SIZE}
	avrdude -c ${PROGRAMMER} -P ${PORT} -p ${PARTNO} ${OPTIONS} \
	  -U eeprom:w:./${NAME}.eep:a


#
#  misc
#

# create distribution package
.PHONY: dist clean
dist: clean
	sh ./notice.sh > notice.new
	mv notice.new NOTICE.txt
	cd ..; tar -czf ${DIST}/${DIST}.tgz \
	  ${DIST}/*.h ${DIST}/*.c ${DIST}/*.S ${DIST}/bitmaps/*.h \
	  ${DIST}/Makefile ${DIST}/README ${DIST}/CHANGES \
	  ${DIST}/README.de ${DIST}/CHANGES.de ${DIST}/Clones \
	  ${DIST}/EUPL-v1.2.txt ${DIST}/OFL-1.1.txt ${DIST}/dep ${DIST}/gcrt1.inc-builder \
	  ${DIST}/T4.inc ${DIST}/README.md ${DIST}/live.cjs ${DIST}/sim.cjs ${DIST}/test.cjs \
	  ${DIST}/symbols.cjs \
	  ${DIST}/check.sh ${DIST}/.node-version \
	  ${DIST}/.gitattributes ${DIST}/.gitignore \
	  ${DIST}/notice.sh ${DIST}/NOTICE.txt \
	  ${DIST}/preview.png ${DIST}/preview.png.license

# clean up
clean:
	-rm -rf ${OBJECTS} ${NAME} dep/* *.tgz
	-rm -rf ${NAME}.hex ${NAME}.eep ${NAME}.lss ${NAME}.map
	-rm -rf gcrt1.inc build-version.inc build-version.inc.new


#
#  MCU fuses
#

# ATmega 328/328P
ifeq (${MCU},atmega328)
  FAMILY = atmega328_324_640
endif

# ATmega 328PB
ifeq (${MCU},atmega328pb)
  FAMILY = atmega328pb
endif

# ATmega 324P/324PA
ifeq (${MCU},atmega324p)
  FAMILY = atmega328_324_640
endif

# ATmega 640
ifeq (${MCU},atmega640)
  FAMILY = atmega328_324_640
endif

# ATmega 644/644P/644PA
ifeq (${MCU},atmega644)
  FAMILY = atmega328_324_640
endif

# ATmega 1280
ifeq (${MCU},atmega1280)
  FAMILY = atmega328_324_640
endif

# ATmega 1284/1284P
ifeq (${MCU},atmega1284)
  FAMILY = atmega328_324_640
endif

# ATmega 2560
ifeq (${MCU},atmega2560)
  FAMILY = atmega328_324_640
endif

# ATmega 328/324/640/644/1280/1284/2560
ifeq (${FAMILY},atmega328_324_640)
  # high byte: use default settings, disable JTAG
  HFUSE = -U hfuse:w:0xd9:m
  # extended byte: BOD level 4.3V
  EFUSE = -U efuse:w:0xfc:m
  # low byte: clock settings
  ifeq (${FREQ},1)
    # internal RC oscillator (8MHz) and /1 clock divider
    LFUSE_RC = -U lfuse:w:0x62:m
    # external 8MHz crystal, full swing osc, /8 clock divider
    LFUSE_CRYSTAL = -U lfuse:w:0x77:m
    # external 8MHz crystal, low power osc, /8 clock divider
    LFUSE_LOWPOWER = -U lfuse:w:0x7f:m
  endif
  ifeq (${FREQ},8)
    # internal RC oscillator (8MHz) and /1 clock divider
    LFUSE_RC = -U lfuse:w:0xe2:m
    # external 8MHz crystal, full swing osc, /1 clock divider
    LFUSE_CRYSTAL = -U lfuse:w:0xf7:m
    # external 8MHz crystal, low power osc, /1 clock divider
    LFUSE_LOWPOWER = -U lfuse:w:0xff:m
  endif
  ifeq (${FREQ},16)
    # internal RC oscillator (8MHz) not possible
    LFUSE_RC =
    # external 16MHz crystal, full swing osc, /1 clock divider
    LFUSE_CRYSTAL = -U lfuse:w:0xf7:m
    # external 16MHz crystal, low power osc, /1 clock divider
    LFUSE_LOWPOWER = -U lfuse:w:0xff:m
  endif
  ifeq (${FREQ},20)
    # internal RC oscillator (8MHz) not possible
    LFUSE_RC =
    # external 20MHz crystal, full swing osc, /1 clock divider
    LFUSE_CRYSTAL = -U lfuse:w:0xf7:m
    # external 20MHz crystal, low power osc, /1 clock divider
    LFUSE_LOWPOWER = -U lfuse:w:0xff:m
  endif
endif

# ATmega 328PB
ifeq (${FAMILY},atmega328pb)
  # high byte: use default settings
  HFUSE = -U hfuse:w:0xd9:m
  # extended byte: BOD level 4.3V, CFD disabled
  EFUSE = -U efuse:w:0xf4:m
  # low byte: clock settings
  ifeq (${FREQ},8)
    # internal RC oscillator (8MHz) and /1 clock divider
    LFUSE_RC = -U lfuse:w:0xe2:m
    # external crystal with full swing osc not supported, use low power osc
    LFUSE_CRYSTAL = -U lfuse:w:0xff:m
    # external 8MHz crystal, low power osc, /1 clock divider
    LFUSE_LOWPOWER = -U lfuse:w:0xff:m
  endif
  ifeq (${FREQ},16)
    # internal RC oscillator (8MHz) not possible
    LFUSE_RC =
    # external crystal with full swing osc not supported, use low power osc
    LFUSE_CRYSTAL = -U lfuse:w:0xff:m
    # external 16MHz crystal, low power osc, /1 clock divider
    LFUSE_LOWPOWER = -U lfuse:w:0xff:m
  endif
endif

# select low byte
ifeq (${OSCILLATOR},RC)
  LFUSE = ${LFUSE_RC}
endif
ifeq (${OSCILLATOR},Crystal)
  LFUSE = ${LFUSE_CRYSTAL}
endif
ifeq (${OSCILLATOR},LowPower)
  LFUSE = ${LFUSE_LOWPOWER}
endif

# check fuses
FUSES =
ifneq ($(strip ${LFUSE}),)
  ifneq ($(strip ${HFUSE}),)
    FUSES = ${LFUSE} ${HFUSE} ${EFUSE}
  endif
endif

# set fuses
.PHONY: fuses
fuses:
  ifeq ($(strip ${FUSES}),)
	@echo Invalid fuse settings!
  else
	avrdude -c ${PROGRAMMER} -P ${PORT} -p ${PARTNO} ${OPTIONS} ${FUSES}
  endif
