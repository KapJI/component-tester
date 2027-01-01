/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

void LCD_CharPos(uint8_t x, uint8_t y);
void LCD_Char(unsigned char c);

/* Classic result screens for the 128x64 T4. Reuse Markus's numeric
 * formatting and measurement order. The other screens use the stock UI.
 *
 * Every card has a title bar and the main value at the same place in large
 * characters. The other values and the circuit are below them. */
#include <string.h>
#include "T4_texts.h"
#include "build-version.inc"

/* A card is drawn twice, first for the upper and then for the lower half of
 * the display, since a buffer for all of it needs too much memory. */
static uint8_t pixels[4][128], top;
static char lines[8][17];
static uint8_t capturing, cardShown, pinA, pinB;

/* Prepared texts of the card */
static uint8_t kind;              /* COMP_... or one of these */
#define CARD_SPLASH      200
#define CARD_PROBING     201
#define CARD_EMPTY       202      /* RCL monitor without a component */
#define CARD_DIODES      203      /* two anti-parallel diodes */
#define CARD_DIVIDER     205      /* two resistors that share a pin */
/* Warnings */
#define CARD_DISCHARGE   206      /* failed discharge */
#define CARD_BATTERY     207      /* low battery */
#define CARD_MISMATCH    208      /* EEPROM data of another build */
static const char *title, *label, *value;
static const char *mode;          /* circuit used for h_FE */
static const char *items[7];      /* other values */
static uint8_t itemCount;
static uint8_t share;             /* left resistor in % of both */

/* Optional E series norm values below the measured value */
#if defined (SW_R_EXX) || defined (SW_E6) || defined (SW_E12)
  #define NORM_VALUES
#endif

/* Other 8x8 fonts have a lookup table. */
#ifndef FONT_INDEX
  #define FONT_INDEX(c) pgm_read_byte(&FontTable[c])
#endif

/* Sizes of characters */
#define SMALL            0        /* 6x8 */
#define NORMAL           1        /* 8x8, the font of the menus */
#define BIG              2        /* large values, see UI_TERMINUS_VALUES in config.h */

/* Large digits with units in the 8x8 font: distance to the next character */
#if defined (UI_ROUNDED_VALUES)
  #define DIGIT_WIDTH    11
#elif defined (UI_COMPACT_VALUES)
  #define DIGIT_WIDTH    13
  #ifndef FONT_8X8_T4_BOLD
    #error <<< UI_COMPACT_VALUES needs the digits of FONT_8X8_T4_BOLD! >>>
  #endif
#endif

/* Capture the lines of a single component. The caller selects the endpoints
 * before the standard Show_* code writes the existing, unit-scaled results.
 * The 17th byte terminates each line. */

void T4_Begin(uint8_t a, uint8_t b)
{
  pinA = a;
  pinB = b;
  memset(lines, 0, sizeof lines);
  itemCount = 0;
  label = value = "";
  capturing = 1;
  LCD_CharPos(1, 1);
}

#ifdef UI_ENGLISH_RUSSIAN
const char NoneText[] = "No component\0Детали нет";

/* Select the language of a text. The translation follows the English text. */
const char *T4_Text(const char *s)
{
  if (Language)
    while (*s++) ;
  return s;
}
#endif

/* Show a text that is not stored in the EEPROM. */
void T4_Message(const char *s, uint8_t line)
{
  LCD_CharPos(1, line);
  while (*s)
    LCD_Char(*s++);
}

static void dot(uint8_t x, uint8_t y)
{
  y -= top;
  if (x < 128 && y < 32) pixels[y >> 3][x] ^= 1 << (y & 7);
}

static void box(uint8_t x, uint8_t y, uint8_t w, uint8_t h)
{
  while (w--)
    for (uint8_t i = 0; i < h; i++)
      dot(x + w, y + i);
}

/* Draw a vertical strip of up to 16 pixels, low bit at top. */
__attribute__((noinline)) static void strip(uint8_t x, uint8_t y, uint16_t bits)
{
  for (; bits; bits >>= 1, y++)
    if (bits & 1) dot(x, y);
}

#ifdef UI_TERMINUS_VALUES
/* Index of a character in the list of a font, 0xff if it isn't included. */
__attribute__((noinline)) static uint8_t charIndex(uint8_t c, const char *list)
{
  uint8_t i = 0, known;
  while ((known = pgm_read_byte(list++)) && known != c)
    i++;
  return known ? i : 0xff;
}

/* Width of a character, a decimal point in small readings is narrow */
static uint8_t advance(uint8_t c, uint8_t size)
{
  if (size == NORMAL) return 8;
  if (size == BIG) return 11;
  return c == DECIMAL_POINT[0] ? 3 : 6;
}
#else
/* Index of a character in the 6x8 font. Unknown ones are shown as a space. */
__attribute__((noinline)) static uint8_t smallIndex(uint8_t c)
{
  uint8_t i = sizeof(SmallChars) - 2;
  while (i && pgm_read_byte(&SmallChars[i]) != c)
    i--;
  return i;
}

/* Width of a character, a decimal point in readings is narrow */
static uint8_t advance(uint8_t c, uint8_t size)
{
  if (size == NORMAL) return 8;
  #ifdef DIGIT_WIDTH
  if (size == BIG) return (uint8_t)(c - '0') < 10 ? DIGIT_WIDTH : 8;
  return c == DECIMAL_POINT[0] ? 3 : 6;
  #else
  return (c == DECIMAL_POINT[0] ? 3 : 6) << (size == BIG);
  #endif
}
#endif

static uint8_t width(const char *s, uint8_t size)
{
  uint8_t w = 0;
  while (*s)
    w += advance(*s++, size);
  return w;
}

/* Position of a character in FontData, 0xff if there is no bitmap */
__attribute__((noinline)) static uint8_t fontIndex(uint8_t c)
{
  return FONT_INDEX(c);
}

#ifdef T4_FONT_SEVEN_COLUMNS
/* Column of a character of the 8x8 font */
__attribute__((noinline)) static uint8_t fontColumn(uint8_t index, uint8_t x)
{
  uint16_t at = 8 * index + x;
  if (index >= FONT_SYMBOLS) {
    if (x == 7) return 0;
    at -= index - FONT_SYMBOLS;
  }
  return pgm_read_byte(&FontData[at]);
}
#else
#define fontColumn(index, x) pgm_read_byte(&FontData[8 * (index) + (x)])
#endif

#ifdef UI_TERMINUS_VALUES
/* The fonts store vertical strips of 8 or 16 pixels, low bit at top. Return the
 * position behind the text. */
static uint8_t textAt(uint8_t x, uint8_t y, const char *s, uint8_t size)
{
  uint8_t c;
  while ((c = *s++)) {
    uint8_t id = size == NORMAL ? fontIndex(c) :
                 charIndex(c, size == BIG ? BigChars : SmallChars);
    uint8_t left = size == SMALL && c != DECIMAL_POINT[0] ? x + 1 : x;
    x += advance(c, size);
    if (id == 0xff) continue;       /* leave a gap if there is no bitmap */
    uint8_t i = 0;
    if (size == BIG && (c | 0x20) != 'm') i = 1, left++;    /* column 0 is empty */
    for (; i < (size == NORMAL ? 8 : size == BIG ? 10 : 5); i++) {
      uint16_t bits = size == NORMAL ? fontColumn(id, i) :
                      size == BIG ? pgm_read_word(&BigFont[9 * id + i - 1]) :
                      pgm_read_byte(&SmallFont[5 * id + i]);
      strip(left++, y, bits);
    }
  }
  return x;
}
#elif defined (DIGIT_WIDTH)
/* The fonts store vertical strips of eight or 16 pixels, low bit at top. Return
 * the position behind the text. Large values are 14 rows high, with their units
 * at the bottom. Each dot is drawn once, because a second time would clear it. */
static uint8_t textAt(uint8_t x, uint8_t y, const char *s, uint8_t size)
{
  uint8_t c;
  while ((c = *s++)) {
    uint8_t digit = c - '0';
    if (size == BIG && c == '-') {
      box(x, y + 6, 6, 2);
    } else if (size == BIG && c == DECIMAL_POINT[0]) {
      box(x + 2, y + 11, 3, 3);
      #ifdef UI_COMMA
      box(x + 2, y + 14, 2, 1);
      #endif
    } else if (size == BIG && digit < 10) {
      #ifdef UI_ROUNDED_VALUES
      for (uint8_t i = 0; i < 9; i++)
        strip(x + i, y, pgm_read_word(&BigDigits[9 * digit + i]));
      #else
      /* Rounded Bold with doubled dots. The columns between two others connect
       * their dots, also the diagonal ones, so the steps are smaller. */
      uint8_t last = 0, left = x, id = fontIndex(c);
      for (uint8_t i = 0; i < 6; i++) {     /* the other two are empty */
        uint8_t bits = fontColumn(id, i), both = last & bits;
        uint8_t cross = ((last >> 1) & bits) | ((bits >> 1) & last);
        uint8_t even = both | (cross << 1), odd = both | cross;
        last = bits;
        for (uint8_t side = 0; side < 2; side++) {
          for (uint8_t j = y; even | odd; even >>= 1, odd >>= 1, j += 2) {
            if (even & 1) dot(left, j);
            if (odd & 1) dot(left, j + 1);
          }
          left++;
          even = odd = bits;
        }
      }
      #endif
    } else {
      uint8_t small = size == SMALL;
      uint8_t id = small ? smallIndex(c) : fontIndex(c);
      uint8_t left = x, row = size == BIG ? y + 7 : y;
      if (small && c != DECIMAL_POINT[0]) left++;
      if (id != 0xff)         /* leave a gap if there is no bitmap */
        for (uint8_t i = 0; i < (small ? 5 : 8); i++)
          strip(left++, row, small ? pgm_read_byte(&SmallFont[5 * id + i]) : fontColumn(id, i));
    }
    x += advance(c, size);
  }
  return x;
}
#else
/* The fonts store vertical eight-pixel strips, low bit at top. Return the
 * position behind the text. */
static uint8_t textAt(uint8_t x, uint8_t y, const char *s, uint8_t size)
{
  uint8_t dots = size == BIG ? 2 : 1, c;
  while ((c = *s++)) {
    uint8_t left = x, normal = size == NORMAL;
    uint8_t id = normal ? fontIndex(c) : smallIndex(c);
    if (id != 0xff) {         /* leave a gap if there is no bitmap */
      if (!normal && c != DECIMAL_POINT[0]) left += dots;
      for (uint8_t i = 0; i < (normal ? 8 : 5); i++) {
        uint8_t bits = normal ? fontColumn(id, i) : pgm_read_byte(&SmallFont[5 * id + i]);
        for (uint8_t j = y; bits; bits >>= 1, j += dots)
          if (bits & 1) box(left, j, dots, dots);
        left += dots;
      }
    }
    x += advance(c, size);
  }
  return x;
}
#endif

/* Show a text with its middle at x. */
static uint8_t middle(uint8_t y, const char *s, uint8_t size, uint8_t x)
{
  return textAt(x - width(s, size) / 2, y, s, size);
}

static uint8_t centered(uint8_t y, const char *s)
{
  return middle(y, s, NORMAL, 65);
}

/* Draw the number of a pin, with a box if the pin is used. */
static void terminal(uint8_t x, uint8_t y, uint8_t pin, uint8_t used)
{
  char s[2] = {'1' + pin, 0};
  if (used) {
    box(x - 5, y, 11, 9);
    textAt(x - 3, y + 1, s, NORMAL);
  } else
    textAt(x - 3, y + 1, s, SMALL);
}

static void terminals(void)
{
  for (uint8_t i = 0; i < 3; i++)
    terminal(9 + 55 * i, 55, i, i == pinA || i == pinB);
}

static void diode(uint8_t x, uint8_t y, uint8_t right)
{
  int8_t dir = right ? 1 : -1;
  for (uint8_t i = 0; i < 10; i++) {
    uint8_t r = (10 - i) / 2;
    box(x + (i - 5) * dir, y - r, 1, 2 * r + 1);
  }
  box(x + 5 * dir, y - 5, 1, 11);
}

/* Startup screen: a chip with the ComponentTester+ wordmark */
static void splash(void)
{
  for (uint8_t x = 12; x < 118; x += 11) {
    box(x, 5, 5, 5);
    box(x, 38, 5, 5);
  }
  box(2, 10, 124, 28);
  box(2, 21, 1, 6);       /* notch */
  box(3, 22, 1, 4);
  box(6, 32, 3, 3);       /* mark of pin 1 */

  /* The wordmark has 112 columns in LCD pages 2 and 3. To save flash, each
   * is an index of one of these bit patterns, with the top pixel in the low
   * bit. */
  static const uint16_t patterns[] PROGMEM = {
    0x0ff8, 0x1ffc, 0x180c, 0x1c1c, 0x0c18, 0x0000, 0x0fc0, 0x1fe0,
    0x1860, 0x0060, 0x1fc0, 0x7fe0, 0x0040, 0x1960, 0x19e0, 0x09c0,
    0x1ff8, 0x000c, 0x19c0, 0x1be0, 0x1b60, 0x1f60, 0x0e60, 0x00c0,
    0x0180, 0x0ff0,
  };
  static const uint8_t logo[] PROGMEM = {
    /* C */ 0, 1, 2, 2, 3, 4, 5,
    /* o */ 6, 7, 8, 8, 7, 6, 5,
    /* m */ 7, 7, 9, 9, 10, 7, 9, 7, 10, 5,
    /* p */ 11, 11, 8, 8, 7, 6, 5,
    /* o */ 6, 7, 8, 8, 7, 6, 5,
    /* n */ 7, 7, 12, 9, 7, 10, 5,
    /* e */ 6, 7, 13, 13, 14, 15, 5,
    /* n */ 7, 7, 12, 9, 7, 10, 5,
    /* t */ 9, 0, 16, 8, 5,
    /* T */ 17, 17, 1, 1, 17, 17, 5,
    /* e */ 6, 7, 13, 13, 14, 15, 5,
    /* s */ 18, 19, 20, 20, 21, 22, 5,
    /* t */ 9, 0, 16, 8, 5,
    /* e */ 6, 7, 13, 13, 14, 15, 5,
    /* r */ 7, 7, 23, 9, 9, 5, 5,
    /* + */ 24, 24, 24, 25, 25, 24, 24, 24,
  };
  for (uint8_t i = 0; i < sizeof logo; i++)
    strip(8 + i, 16, pgm_read_word(patterns + pgm_read_byte(logo + i)));
  centered(50, T4_BUILD_LABEL);
}

#ifndef BAT_NONE
/* An empty battery */
static void batteryBox(uint8_t x, uint8_t y)
{
  box(x, y, 23, 11);
  box(x + 1, y + 1, 21, 9);
  box(x + 23, y + 3, 2, 5);
}

/* Show the battery with its voltage and status, such as "9.4V" or "7.1V weak" */
static void battery(uint8_t y, const char *s)
{
  uint16_t charge = Cfg.Vbat;
  #ifdef BAT_EXT_UNMONITORED
  if (charge < 900) charge = 9100;        /* external power supply */
  #endif
  uint8_t x = 49 - 4 * strlen(s);
  batteryBox(x, y);
  /* One bar for each 0.6 V from 6.7 V to 9.1 V. The tester turns off at 6.4 V. */
  for (uint8_t i = 2; i < 22 && charge >= 6700; i += 4, charge -= 600)
    box(x + i, y + 2, 3, 7);
  textAt(x + 29, y + 2, s, NORMAL);
}
#endif

#if CYCLE_MAX < 255
extern uint8_t MissedParts;               /* in main.c */
#endif

/* Probing and "No component": a symbol and what the tester or the button does */
static void status(void)
{
  /* The right halves of the symbols, from the inside to the outside. The left
   * ones are the same. Each strip has 16 pixels, with the top one in the low
   * bit. They are drawn on a box, so their pixels are inverted there. */
  static const uint16_t hourglass[] PROGMEM = {
    0x8b63, 0x8e33, 0x9c9b, 0xb9cf, 0xf3e7, 0x07f0, 0x0ff8, 0xffff,
    0xffff,
  };
  static const uint16_t contacts[] PROGMEM = {
    0xf18f, 0x0180, 0x0180, 0x1188, 0x318c, 0x6186, 0xc263, 0x8671,
    0x07b0, 0x07b0, 0x07b0, 0x0670, 0x0260,
  };
  const uint16_t *strips = contacts;
  const char *text = TEXT_NONE;
  uint8_t n = sizeof contacts / 2, y = 2, line = 22;

  if (kind == CARD_PROBING) {
    strips = hourglass;
    text = value;
    n = sizeof hourglass / 2;
    y = 15;
    line = 42;
    #ifndef BAT_NONE
    #ifdef UI_BATTERY_LASTLINE
    if (lines[0][0])                      /* otherwise it's shown later */
    #endif
    {
      y = 6;
      line = 31;
      box(8, 44, 112, 1);
      battery(49, lines[0]);
    }
    #endif
    box(55, y - 2, 18, 20);
  } else {
    box(37, 9, 54, 2);                    /* wires */
    if (Cfg.OP_Mode & OP_AUTOHOLD
        #if CYCLE_MAX < 255
        || MissedParts >= CYCLE_MAX       /* turns off instead of a retry */
        #endif
       )
      box(centered(36, TEXT_PRESS_TEST) - 35, 34, 36, 11);  /* like a button */
    else
      centered(36, TEXT_RETRY);
    box(36, 49, 56, 1);
    centered(54, TEXT_MENU);
  }
  centered(line, text);
  while (n--) {
    uint16_t bits = pgm_read_word(strips + n);
    strip(64 + n, y, bits);
    strip(63 - n, y, bits);
  }
}

/* Width of some of the other values with a gap of 8 dots behind each */
static uint8_t rowWidth(uint8_t from, uint8_t to)
{
  uint8_t w = 0;
  for (; from < to; from++)
    w += width(items[from], SMALL) + 8;
  return w;
}

/* Show some of the other values side by side. */
static void row(uint8_t y, uint8_t from, uint8_t to)
{
  uint8_t x = 67 - rowWidth(from, to) / 2;
  for (; from < to; from++) {
    textAt(x, y, items[from], SMALL);
    x += width(items[from], SMALL) + 8;
  }
}

/* Component with two pins: a small label is in front of the main value. */
static void pair(void)
{
  uint8_t a = 9 + 55 * pinA, b = 9 + 55 * pinB;
  uint8_t l = a < b ? a : b, r = a < b ? b : a, mid = (l + r) / 2;
  uint8_t y = 47, w = width(label, SMALL);
  terminals();

  uint8_t x = 63 - (width(value, BIG) + w) / 2, valueRow = 12;

  /* Use a second line if the values are too long for a single one. That needs
   * all rows of the display to keep a gap of one dot between the elements. */
  uint8_t sum = rowWidth(0, itemCount);
  if (sum > 134) {
    uint8_t line = 28;
    valueRow = 11;
    y = 50;
    if (kind == COMP_DIODE) {     /* higher, but the voltage has no descender */
      line = 26;
      y = 49;
    }
    row(line, 0, 1);
    row(line + 9, 1, itemCount);
  } else if (sum)
    row(30, 0, itemCount);
  textAt(x, valueRow + 7, label, SMALL);
  textAt(x + w, valueRow, value, BIG);
  if (kind == CARD_EMPTY) return;

  for (uint8_t i = y; ++i < 55;) {
    dot(l, i);
    dot(r, i);
  }
  w = kind == COMP_CAPACITOR ? 3 : kind == COMP_DIODE ? 5 : 12;
  box(l, y, r - l + 1, 1);
  box(mid - w, y, 2 * w + 1, 1);          /* gap for the symbol */
  if (kind == COMP_INDUCTOR) {
    for (x = mid - 12; x < mid + 12; x += 6) {
      box(x, y - 2, 1, 3);
      dot(x + 1, y - 3);
      box(x + 2, y - 4, 3, 1);
      dot(x + 5, y - 3);
    }
    box(mid + 12, y - 2, 1, 3);
  } else if (kind == COMP_RESISTOR) {
    box(mid - 12, y - 4, 25, 9);
    box(mid - 11, y - 3, 23, 7);
  } else if (kind == COMP_DIODE)
    diode(mid, y, a < b);
  else {
    box(mid - 3, y - 4, 2, 9);
    box(mid + 2, y - 4, 2, 9);
  }
}

/* Two resistors with their total. The bar shows how they share it, and the pin
 * that they have in common is below the pointer, like the wiper of a
 * potentiometer. */
static void divider(void)
{
  const char *s = lines[0];
  uint8_t x = 42 - width(s, BIG) / 2;
  textAt(x, 16, TEXT_TOTAL, NORMAL);
  textAt(x + 43, 12, s, BIG);
  textAt(4, 32, lines[1], NORMAL);
  s = lines[2];
  textAt(126 - width(s, NORMAL), 32, s, NORMAL);
  terminal(9, 41, pinA, 1);
  terminal(119, 41, pinB, 1);
  x = 19 + (share * 233 >> 8);            /* 0-100 % are 91 dots */
  box(17, 42, 95, 7);
  box(18, 43, 93, 5);
  box(19, 44, x - 19, 3);
  box(x, 43, 1, 5);
  for (uint8_t i = 0; i < 4; i++)
    box(x - i, 50 + i, 2 * i + 1, 1);
  terminal(x, 55, 3 - pinA - pinB, 1);
  utoa(share, OutBuffer, 10);
  if (x < 94) x += 11;
  else x -= 17 + width(OutBuffer, NORMAL);      /* no space on the right */
  textAt(textAt(x, 56, OutBuffer, NORMAL), 56, "%", NORMAL);
}

static void diodeRow(uint8_t y, Diode_Type *d, const char *s)
{
  terminal(6, y, d->A, 1);
  terminal(44, y, d->C, 1);
  box(12, y + 4, 8, 1);
  diode(25, y + 4, 1);
  box(31, y + 4, 8, 1);
  textAt(54, y - 2, s, BIG);
}

/* Row of the left pin of each symbol in symbols_24x24_vfp.h */
static const uint8_t LeftPin[] PROGMEM =
  {11, 11, 16, 6, 16, 6, 15, 7, 11, 11, 19, 20, 4, 6};

/* The line with the voltage of a flyback diode starts with a diode symbol. */
static uint8_t isDiode(const char *s)
{
  return s[0] == LCD_CHAR_DIODE_AC && s[1] == ' ';
}

/* Byte of a component symbol. The bytes of its rows follow each other. */
__attribute__((noinline)) static uint8_t symbolByte(uint8_t id, uint8_t n)
{
  #ifdef SYMBOLS_PACKED
  uint8_t start = pgm_read_byte(&SymbolOffsets[SYMBOL_BYTES_N / 3 * id + n / 3]);
  return pgm_read_byte(&SymbolPool[start + n % 3]);
  #else
  return pgm_read_byte(&SymbolData[SYMBOL_BYTES_N * id + n]);
  #endif
}

/* Component with three pins: stock symbol and a column of values */
static void semi(void)
{
  uint8_t id = Check.Symbol;
  for (uint8_t i = 0; i < SYMBOL_BYTES_N; i++) {
    strip(11 + i % 24, 24 + i / 24 * 8, symbolByte(id, i));
  }
  /* The pins on the right side of the symbols are in different columns. */
  uint8_t y, x = id == 10 || id == 12 ? 23 : id == 11 ? 24 : 28;
  for (uint8_t i = 0; i < 3; i++) {
    uint8_t pin = (&Semi.A)[i], pos = pgm_read_byte(&PinTable[3 * id + i]);
    y = pgm_read_byte(&LeftPin[id]) + 20;
    if (pos & PIN_LEFT) {
      terminal(5, y, pin, 1);
      if (id != 11) dot(11, y + 4);
    } else {
      uint8_t line = 47;            /* above or below the number */
      y = 49;
      if (pos & PIN_TOP) y = 13, line = 22;
      terminal(x, y, pin, 1);
      box(x, line, 1, 2);
    }
  }

  textAt(40, 11, label, SMALL);
  textAt(46 + width(label, SMALL), 11, mode, SMALL);
  const char *flyback = lines[1] + 8;         /* after "123=CBE " */
  if (kind == COMP_BJT) textAt(108, 11, flyback, SMALL);
  textAt(40, 21, value, BIG);
  y = 38;
  for (uint8_t i = 0; i < itemCount; i++) {
    const char *s = items[i];
    if (s == label) continue;
    x = 40;
    if (isDiode(s) && *flyback) {   /* show its pins instead of the symbol */
      textAt(x, y, flyback, SMALL);
      x += 18;
      s++;
    }
    textAt(x, y, s, SMALL);
    y += 9;
  }
}

/* A warning sign, and beside it the pin and its voltage, what to do, or the
 * voltage of the battery */
static void warning(void)
{
  const char *s = lines[0];
  uint8_t y, size = BIG;

  /* triangle with an exclamation mark, the high byte is half of the width */
  uint16_t half = 0x11c;
  for (y = 23; y < 52; y++) {
    uint8_t w = half >> 8;
    box(24 - w, y, 2 * w, 1);
    half += 147;
  }
  box(22, 32, 4, 5);
  box(23, 37, 2, 6);
  box(22, 45, 4, 3);

  #ifndef BAT_NONE
  if (kind == CARD_BATTERY) {
    batteryBox(74, 22);
    y = 39;
  } else
  #endif
  {
    #ifdef UI_ENGLISH_RUSSIAN
    static char pin[] = "Pin 1\0Контакт 1";
    pin[14] = pin[4] = '1' + Check.Probe;
    const char *text = T4_Text(pin);
    #else
    static char pin[] = TEXT("Pin 1", "Контакт 1");
    pin[sizeof pin - 2] = '1' + Check.Probe;
    const char *text = pin;
    #endif
    uint8_t line = 21;
    y = 36;
    if (kind == CARD_MISMATCH) {
      text = TEXT_WRITE;
      line = 26;
      s = TEXT_EEP;
      size = NORMAL;
      y = 42;
    }
    middle(line, text, NORMAL, 86);
  }
  middle(y, s, size, 86);
}

static void draw(void)
{
  switch (kind) {               /* screens without a title */
    case CARD_SPLASH:
      splash();
      return;
    case CARD_PROBING:
    case COMP_NONE:
      status();
      return;
  }
  uint8_t warn = kind >= CARD_DISCHARGE;
  box(0, 0, 128, 10 + warn);
  centered(1 + warn, title);
  if (warn) {
    warning();
    return;
  }
  switch (kind) {
    case CARD_DIVIDER:
      divider();
      break;
    case CARD_DIODES:
      diodeRow(17, &Diodes[0], value);
      diodeRow(43, &Diodes[1], lines[2]);
      break;
    default:
      if (kind >= COMP_BJT && kind <= COMP_UJT)
        semi();
      else
        pair();
  }
}

static void show(uint8_t k)
{
  capturing = 0;
  kind = k;
  for (top = 0; top < 64; top += 32) {
    memset(pixels, 0, sizeof pixels);
    draw();
    for (uint8_t i = 0; i < 4; i++) {
      LCD_DotPos(0, top / 8 + i);
      for (uint8_t x = 0; x < 128; x++)
        LCD_Data(pixels[i][x]);
    }
  }
  cardShown = 1;
}

/* Show a card with one of the titles in T4_texts.h. */
__attribute__((noinline)) static void card(uint8_t k, const char *s)
{
  #ifdef UI_ENGLISH_RUSSIAN
  s = T4_Text(s);
  #endif
  title = s;
  show(k);
}

void T4_Splash(void)
{
  show(CARD_SPLASH);
}

/* Show the captured battery voltage and status, if any, and a note instead of
 * "Probing...". */
void T4_Probing(const char *note)
{
  value = *note ? note : TEXT_PROBING;
  show(CARD_PROBING);
}

#ifndef BAT_NONE
/* Show the captured voltage of a low battery, such as "4.6V". */
void T4_LowBattery(void)
{
  card(CARD_BATTERY, TITLE_BATTERY_LOW);
}
#endif

/* The EEPROM data is from another build or damaged. */
void T4_Mismatch(void)
{
  card(CARD_MISMATCH, TITLE_MISMATCH);
}

/* A charged part. What was measured before isn't reliable. */
static void discharge(void)
{
  T4_Begin(0, 0);
  Display_Value(Check.U, -3, 'V');
  card(CARD_DISCHARGE, TITLE_REMOVE);
}

/* Split a line at the first space and return the second part. */
static char *split(char *s)
{
  while (*s)
    if (*s++ == ' ') {
      s[-1] = 0;
      break;
    }
  return s;
}

/* Replace a label with three characters and a space. The new one is longer and
 * starts in the last three bytes of the line before. They are free: only the
 * line of a diode can be so long, and its second value has been moved by then. */
static char *relabel(char *s, const char *text)
{
  uint8_t n = strlen(text);
  return memcpy(s + 4 - n, text, n);
}

/* Add the captured lines from the third one to the other values. */
static void addItems(void)
{
  for (uint8_t n = 2; n < 8 && lines[n][0]; n++) {
    /* not lines[n], because relabel() goes back into the line before */
    char *s = (char *)&lines + n * sizeof lines[0];
    #ifdef SW_HFE_CURRENT
    if (Check.Found == COMP_BJT) ;            /* I_C or I_E */
    else
    #endif
    if (s[0] == 'I' && s[1] == '_') {         /* I_l or I_R */
      s = relabel(s, s[2] == 'R' ? SMALL_REVERSE : SMALL_LEAK);
    }
    #ifdef SW_C_VLOSS
    if (s[0] == 'V' && s[2] == 'l') {         /* V_l */
      s = relabel(s, SMALL_LOSS);
    }
    #endif
    items[itemCount++] = s;
  }
}

/* Show the captured text without a diagram. */
static void plain(void)
{
  for (uint8_t i = 0; i < 8; i++) {
    #ifdef NORM_VALUES
    /* A second norm value is indented, so its line starts with zeros. */
    uint8_t n = 0;
    while (n < 16 && !lines[i][n]) n++;
    if (n < 16) memset(lines[i], ' ', n);
    #endif
    if (lines[i][0])
      T4_Message(lines[i], i + 1);
  }
}

/* Show a resistor, capacitor or inductor. Its second value can be in the
 * same line. */
static void passive(uint8_t type, const char *name)
{
  char *s = split(lines[1]);
  value = lines[1];
  if (*s && (*s < '0' || *s > '9'))
    s[-1] = ' ';                /* not a second value, the prefix is damaged */
  else if (*s) {
    items[itemCount++] = lines[7];
    if (type == COMP_CAPACITOR)
      strcpy(lines[7], "ESR ");
    else {
      strcpy(lines[7], "R ");
      value = s;
      s = lines[1];
    }
    strcat(lines[7], s);
  }
  addItems();
  card(type, name);
}

/* RCL monitor: the type is 1 without a component. */
void T4_Monitor(uint8_t type)
{
  if (Check.Found == COMP_ERROR)
    discharge();
  else
    passive(type == 1 ? CARD_EMPTY : type, TITLE_MONITOR);
}

/* Show a component with three pins. The pins fit only the default symbols. */
static void semiValues(void)
{
  #if defined (UI_NO_TEXTPINOUT) || ! defined (SYMBOLS_24X24_VFP)
  plain();
  #else
  addItems();
  /* The first other value is the main one, but not the voltage of a flyback
   * diode after a diode symbol. V_GS(off) has its value in the last line after
   * a space. */
  char *s = lines[isDiode(lines[2]) ? 3 : 2];
  label = s;
  if (itemCount > 1 && items[itemCount - 1][0] == ' ') {
    s = lines[--itemCount + 2];
    label = items[itemCount - 1];
  }
  if (strchr(lines[1], 'x')) items[itemCount++] = SMALL_SYMMETRICAL;
  if (itemCount <= 4) {
    char *end;
    value = s = split(s);
    mode = end = split(s);
    /* Only h_FE has something after the value. Otherwise, or without a number,
     * a label or the prefix in the EEPROM is damaged. */
    if ((uint8_t)(*s - '-') <= '9' - '-' && (!*end || Check.Found == COMP_BJT)) {
      title = lines[0];
      UI.SymbolLine = 0;
      show(Check.Found);
      return;
    }
    if (*end) end[-1] = ' ';     /* can be the first character of s */
    if (*s) s[-1] = ' ';
  }
  plain();
  #endif
}

/* Capture a resistance and start the next line. */
static void capture(const Resistor_Type *r)
{
  Display_Value(r->Value, r->Scale, LCD_CHAR_OMEGA);
  Display_NextLine();
}

static Resistor_Type sum;         /* both resistors in series */

/* A resistance with the scale of the sum */
__attribute__((noinline)) static uint32_t scaled(const Resistor_Type *r)
{
  return RescaleValue(r->Value, r->Scale, sum.Scale);
}

/* A resistance in percent of the total, rounded to the nearest one. Adding it up
 * is exact, while 100 * part can be too large. */
__attribute__((noinline)) static uint8_t percent(uint32_t part, uint32_t total)
{
  uint8_t result = 0, i = 100;
  uint32_t rest = total >> 1;
  do {
    rest += part;
    if (rest >= total) {
      rest -= total;
      result++;
    }
    #ifdef UI_LIVE_DIVIDER
    /* The first four additions show if the part is larger than the total by at
     * least 12.5 %. The result is small then. */
    if (rest >= total && i > 96) break;
    #endif
  } while (--i);
  return result;
}

/* Show two resistors that share a pin, such as a potentiometer. "Both" is the
 * resistance between the other pins, if the tester could measure it. Return 0
 * if it's something else. */
uint8_t T4_Divider(const Resistor_Type *R1, const Resistor_Type *R2,
                   const Resistor_Type *Both)
{
  uint8_t b = 3 - R1->A - R1->B, a = 3 - R2->A - R2->B;    /* pins at the ends */
  if (a > b) return T4_Divider(R2, R1, Both);              /* left and right */

  /* 0.01 ohms, or 0.1 ohms from 1.6 Mohm, since a sum of 0.01 ohms can be too large */
  sum.Scale = (uint8_t)((R1->Value | R2->Value) >> 24) ? -1 : -2;
  uint32_t left = scaled(R1), total = left + scaled(R2);
  if (a == b || !total) return 0;
  /* It's much less than the total if there are three resistors. If a potentiometer
   * is turned between the measurements, it can also be much larger. */
  if (Both && ((uint8_t)(Both->A + Both->B - a - b) ||
               percent(scaled(Both), total) < 88))
    return 0;

  T4_Begin(a, b);
  sum.Value = total;
  capture(&sum);
  capture(R1);
  capture(R2);
  share = percent(left, total);
  card(CARD_DIVIDER, TITLE_2_RESISTORS);
  return 1;
}

#ifdef UI_LIVE_DIVIDER
/* Bits of GPIOR0 for TEST: pressed now, pressed once, pressed again. Bit 0 is
 * used in display.c. */
#define TEST_DOWN        5
#define TEST_ONCE        6
#define TEST_AGAIN       7

/* Check TEST each 33 ms, because a measurement of a small resistor needs about
 * 270 ms. The contacts have stopped bouncing after that time. These instructions
 * change neither the registers nor the flags. */
ISR(TIMER0_COMPB_vect, ISR_NAKED)
{
  asm volatile (
    "sbic %[pin], %[button]   \n\t"
    "rjmp 1f                  \n\t"
    "sbic %[state], %[down]   \n\t"
    "reti                     \n\t"
    "sbi  %[state], %[down]   \n\t"
    "sbic %[state], %[once]   \n\t"
    "sbi  %[state], %[again]  \n\t"
    "sbi  %[state], %[once]   \n\t"
    "reti                     \n"
    "1: cbi %[state], %[down] \n\t"
    "reti                     \n"
    :: [pin] "I" (_SFR_IO_ADDR(BUTTON_PIN)), [button] "I" (TEST_BUTTON),
       [state] "I" (_SFR_IO_ADDR(GPIOR0)), [down] "I" (TEST_DOWN),
       [once] "I" (TEST_ONCE), [again] "I" (TEST_AGAIN)
  );
}

/* Follow a potentiometer in continuous mode until it's gone or a key is pressed.
 * Return 0 if there's none.
 * Its pins stay the same, also with the wiper at an end, where the tester could
 * mistake it for one of the ends. */
uint8_t T4_Track(void)
{
  uint8_t from = pinA, end = pinB, to = 3 - from - end, step = 3;
  int8_t misses = -2;
  uint8_t key = KEY_SHORT;      /* start again */
  if (!cardShown || kind != CARD_DIVIDER || (Cfg.OP_Mode & OP_AUTOHOLD))
    return KEY_NONE;
  Check.Resistors = 0;          /* these can have another order */
  GPIOR0 &= ~(1 << TEST_DOWN | 1 << TEST_ONCE | 1 << TEST_AGAIN);
  TCCR0A = 0;                   /* Timer0 counts to 255 */
  TCCR0B = (1 << CS02) | (1 << CS00);       /* clock / 1024 */
  TIMSK0 = (1 << OCIE0B);
  #ifdef SAVE_POWER
  uint8_t sleep = Cfg.SleepMode;
  Cfg.SleepMode = SLEEP_MODE_IDLE;          /* the other mode stops Timer0 */
  #endif

  /* Without a discharge, the next attempt shows the error. */
  while (Check.Found != COMP_ERROR) {
    if (GPIOR0 & (1 << TEST_ONCE)) {
      /* TEST may have been released and pressed again since then. */
      uint8_t up = BUTTON_PIN & (1 << TEST_BUTTON);
      key = TestKey(200, CHECK_KEY_TWICE);
      if ((GPIOR0 & (1 << TEST_AGAIN)) || (up && key)) key = KEY_TWICE;
      else if (!key) key = KEY_SHORT;
      break;
    }

    if (step < 3) {
      /* left end to wiper, wiper to right end, right to left end */
      UpdateProbes2(to, from);
      CheckResistor();
      /* some measurements leave the probes driven */
      ADC_DDR = 0;
      ADC_PORT = 0;
      R_DDR = 0;
      R_PORT = 0;
      uint8_t next = end;
      end = from;
      from = to;
      to = next;
      step++;
      continue;
    }

    /* It ends after three attempts without all resistors, or after six if they
     * don't fit together, because it can be turned quickly for a moment. */
    if (Check.Resistors != 3) misses++;
    else if (T4_Divider(&Resistors[0], &Resistors[1], &Resistors[2])) misses = -1;
    if (++misses >= 6) break;
    #ifndef BAT_NONE
    CheckBattery();             /* turns off on low battery */
    #endif
    /* DischargeProbes() needs at least 0.1 s, so only call it if there's a charge. */
    Check.Resistors = Check.Found = step = 0;
    R_DDR = (1 << R_RH_1) | (1 << R_RH_2) | (1 << R_RH_3) |
            (1 << R_RL_1) | (1 << R_RL_2) | (1 << R_RL_3);
    for (uint8_t probe = TP1; probe <= TP3; probe++)
      if (ReadU(probe) > CAP_DISCHARGED) {
        DischargeProbes();
        break;
      }
  }
  TIMSK0 = 0;
  TCCR0B = 0;                   /* stop Timer0 */
  #ifdef SAVE_POWER
  Cfg.SleepMode = sleep;
  #endif
  return key;
}
#endif

void T4_Finish(void)
{
  uint8_t type = Check.Found;
  if (type == COMP_ERROR && Check.Type == TYPE_DISCHARGE) {
    discharge();
    return;
  }
  if (!capturing) return;
  capturing = 0;

  if (type >= COMP_BJT)
    semiValues();
  #ifdef NORM_VALUES
  else if (type == COMP_RESISTOR || type == COMP_CAPACITOR)
    plain();            /* norm values can be too long for the diagrams */
  #endif
  else if (lines[4][0])
    plain();            /* the diagrams have room for three lines of values */
  else if (type == COMP_NONE) {
    show(COMP_NONE);
  } else if (type == COMP_DIODE) {
    /* "Vf 302mV " or "Vf 302mV (140)": the voltage at the low test current is
     * in parentheses. Show the text if a damaged EEPROM changed the format. */
    char *s = strchr(lines[1] + 3, ' '), *end = strchr(lines[1], 0) - 1;
    if (lines[1][2] != ' ' || !s || (s[1] && (s[1] != '(' || *end != ')'))) {
      plain();
      return;
    }
    *s++ = 0;
    value = lines[1] + 3;       /* the label is "Vf" */
    if (Check.Diodes == 2) {
      card(CARD_DIODES, TITLE_2_DIODES);
      return;
    }
    label = "Vf ";
    if (*s) {
      *end = 0;
      strcpy(lines[7], s + 1);
      strcat(lines[7], SMALL_LOW_CURRENT);
      items[itemCount++] = lines[7];
    }
    addItems();
    card(COMP_DIODE, TITLE_DIODE);
  } else if (type == COMP_CAPACITOR) {
    passive(type, TITLE_CAPACITOR);
  } else {
    /* The stock inductor test appends an H reading to the resistance. */
    if (strchr(lines[1], 'H')) type = COMP_INDUCTOR;
    passive(type, type == COMP_INDUCTOR ? TITLE_INDUCTOR : TITLE_RESISTOR);
  }
}
