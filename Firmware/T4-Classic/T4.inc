/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

void LCD_CharPos(uint8_t x, uint8_t y);
void LCD_Char(unsigned char c);
void Show_Error(void);
extern const unsigned char Version_str[];
/* Classic result screens for the 128x64 T4. Reuse Markus's numeric
 * formatting and measurement order. The other screens use the stock UI.
 *
 * Every card has a title bar. The values and the circuit are below it. */
#include <string.h>

/* A card is drawn twice, first for the upper and then for the lower half of
 * the display, since a buffer for all of it needs too much memory. */
static uint8_t pixels[4][128], top;
static char lines[8][17];
static uint8_t capturing, cardShown, pinA, pinB;

/* Prepared texts of the card */
static uint8_t kind;              /* COMP_... or one of these */
#define CARD_SPLASH      200
#define CARD_PROBING     201
#define CARD_DIODES      203      /* two anti-parallel diodes */
static const char *title, *value;

/* Sizes of characters */
#define NORMAL           1        /* 8x8, the font of the menus */
#define TALL             3        /* 8x8 with double height */

/* Capture the lines of a single component. The caller selects the endpoints
 * before the standard Show_* code writes the existing, unit-scaled results.
 * The 17th byte terminates each line. */

void T4_Begin(uint8_t a, uint8_t b)
{
  pinA = a;
  pinB = b;
  memset(lines, 0, sizeof lines);
  capturing = 1;
}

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

/* The font stores vertical eight-pixel strips, low bit at top. */
static void textAt(uint8_t x, uint8_t y, const char *s, uint8_t size)
{
  uint8_t rows = size == TALL ? 2 : 1, c;
  while ((c = *s++)) {
    uint8_t id = pgm_read_byte(&FontTable[c]);
    if (id == 0xff) {     /* leave a gap if there is no bitmap */
      x += 8;
      continue;
    }
    const uint8_t *src = FontData + 8 * (uint16_t)id;
    for (uint8_t n = 0; n < 8; n++, x++) {
      uint8_t bits = pgm_read_byte(src++);
      for (uint8_t j = y; bits; bits >>= 1, j += rows)
        if (bits & 1) box(x, j, 1, rows);
    }
  }
}

static void centered(uint8_t y, const char *s)
{
  textAt(65 - 4 * strlen(s), y, s, NORMAL);
}

/* Draw the number of a pin. */
static void terminal(uint8_t x, uint8_t y, uint8_t pin)
{
  char s[2] = {'1' + pin, 0};
  box(x - 5, y, 11, 9);
  textAt(x - 3, y + 1, s, NORMAL);
}

static void terminals(void)
{
  for (uint8_t i = 0; i < 3; i++)
    terminal(9 + 55 * i, 55, i);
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

/* Startup screen: a chip with the firmware name */
static void splash(void)
{
  for (uint8_t x = 18; x < 110; x += 12) {
    box(x, 8, 6, 4);
    box(x, 40, 6, 4);
  }
  box(10, 12, 108, 28);
  box(10, 22, 4, 8);      /* notch */
  box(14, 23, 1, 6);
  box(15, 34, 3, 3);      /* mark of pin 1 */
  textAt(26, 19, "T4 Classic", TALL);
  centered(48, lines[0]);
}

#ifndef BAT_NONE
/* Show the battery with its voltage and status, such as "9.36V ok" */
static void battery(const char *s)
{
  uint16_t charge = Cfg.Vbat;
  #ifdef BAT_EXT_UNMONITORED
  if (charge < 900) charge = 9100;        /* external power supply */
  #endif
  uint8_t x = 49 - 4 * strlen(s);
  box(x, 17, 23, 11);
  box(x + 1, 18, 21, 9);
  box(x + 23, 20, 2, 5);
  /* One bar for each 0.6 V from 6.7 V to 9.1 V. The tester turns off at 6.4 V. */
  uint16_t level = 6700;
  for (uint8_t i = 2; i < 22 && charge >= level; i += 4, level += 600)
    box(x + i, 19, 3, 7);
  textAt(x + 29, 19, s, NORMAL);
}
#endif

static void probing(void)
{
  #ifndef BAT_NONE
  if (lines[0][0]) battery(lines[0]);     /* unless it's shown later */
  #endif
  centered(36, value);
  terminals();
}

static void pair(void)
{
  uint8_t a = 9 + 55 * pinA, b = 9 + 55 * pinB;
  uint8_t l = a < b ? a : b, r = a < b ? b : a, mid = (l + r) / 2;
  uint8_t y = 44, d = kind == COMP_DIODE;
  terminals();

  if (!lines[3][0] && lines[2][0] && strlen(lines[1]) + strlen(lines[2]) <= 15) {
    /* Keep short readings on a single line above the circuit. */
    uint8_t x = 60 - 4 * (strlen(lines[1]) + strlen(lines[2]));
    textAt(x, 24, lines[1], NORMAL);
    textAt(x + 8 * (1 + strlen(lines[1])), 24, lines[2], NORMAL);
  } else if (lines[3][0]) {
    /* Place the two secondary results side by side when they fit. */
    if (strlen(lines[2]) + strlen(lines[3]) <= 15) {
      centered(18, lines[1]);
      textAt(0, 28, lines[2], NORMAL);
      textAt(128 - 8 * strlen(lines[3]), 28, lines[3], NORMAL);
    } else {
      centered(17, lines[1]);
      /* The diode is higher, but its first line has no descenders. */
      centered(26 - d, lines[2]);
      centered(35 - d, lines[3]);
      y = 48;
    }
  } else if (lines[2][0]) {
    centered(18, lines[1]);
    centered(28, lines[2]);
  } else
    textAt(64 - 4 * strlen(lines[1]), 20, lines[1], TALL);

  box(l, y + 1, 1, 54 - y);
  box(r, y + 1, 1, 54 - y);
  uint8_t w = kind == COMP_CAPACITOR ? 3 : d ? 5 : 12;
  box(l, y, mid - w - l, 1);
  box(mid + w + 1, y, r - mid - w, 1);
  if (kind == COMP_INDUCTOR) {
    for (uint8_t i = 0; i < 4; i++) {
      uint8_t x = mid - 12 + 6 * i;
      box(x, y - 2, 1, 3);
      dot(x + 1, y - 3);
      box(x + 2, y - 4, 3, 1);
      dot(x + 5, y - 3);
    }
    box(mid + 12, y - 2, 1, 3);
  } else if (kind == COMP_RESISTOR) {
    box(mid - 12, y - 4, 25, 9);
    box(mid - 11, y - 3, 23, 7);
  } else if (d)
    diode(mid, y, a < b);
  else {
    box(mid - 3, y - 4, 2, 9);
    box(mid + 2, y - 4, 2, 9);
  }
}

static void diodeRow(uint8_t y, Diode_Type *d, const char *s)
{
  terminal(9, y, d->A);
  terminal(58, y, d->C);
  box(15, y + 4, 13, 1);
  diode(33, y + 4, 1);
  box(39, y + 4, 14, 1);
  textAt(72, y - 2, s, TALL);
}

/* Transistor with its values */
static void transistor(void)
{
  uint8_t npn = Check.Type & TYPE_NPN;
  terminal(7, 35, Semi.A);
  terminal(37, 19, Semi.B);
  terminal(37, 51, Semi.C);
  box(13, 39, 10, 1);
  box(23, 28, 2, 23);
  for (uint8_t i = 0; i < 7; i++) {
    dot(25 + i, 35 - i);
    dot(25 + i, 43 + i);
  }
  box(31, 23, 1, 6);      /* collector */
  box(31, 50, 1, 6);      /* emitter */
  for (uint8_t i = 1; i <= 4; i++) {
    dot(npn ? 30 - i : 26, npn ? 48 : 44 + i);
    dot(npn ? 30 : 26 + i, npn ? 48 - i : 44);
  }
  textAt(15, 30, "B", NORMAL);
  textAt(21, 18, "C", NORMAL);
  textAt(21, 54, "E", NORMAL);
  uint8_t n = 2;
  while (n < 8 && lines[n][0])
    n++;
  uint8_t step = n <= 5 ? 14 : n == 6 ? 11 : n == 7 ? 9 : 8;
  uint8_t y = (74 - (n - 3) * step) / 2;
  for (uint8_t i = 2; i < n; i++, y += step)
    textAt(52 - 4 * (strlen(lines[i]) == 10), y, lines[i], NORMAL);
}

static void draw(void)
{
  if (kind == CARD_SPLASH) {
    splash();
    return;
  }
  box(0, 0, 128, 10);
  centered(1, title);
  switch (kind) {
    case CARD_PROBING:
      probing();
      break;
    case CARD_DIODES:
      diodeRow(23, &Diodes[0], value);
      diodeRow(47, &Diodes[1], lines[2]);
      break;
    case COMP_NONE:
      centered(28, value);
      terminals();
      break;
    case COMP_BJT:
      transistor();
      break;
    default:
      pair();
  }
}

static void show(uint8_t k)
{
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

void T4_Splash(void)
{
  T4_Begin(0, 0);
  T4_Message("based on ", 1);
  Display_EEString(Version_str);
  capturing = 0;
  show(CARD_SPLASH);
}

/* Show the captured battery voltage and status, if any, and a note. */
void T4_Probing(const char *note)
{
  capturing = 0;
  title = "Probing...";
  value = note;
  show(CARD_PROBING);
}

/* Show the captured text without a diagram. */
static void plain(void)
{
  for (uint8_t i = 0; i < 8; i++)
    if (lines[i][0])
      T4_Message(lines[i], i + 1);
}

/* Show a transistor. Leave exceptional pinouts, extra junctions and long
 * values intact. */
static void bjt(void)
{
  uint8_t basic = strlen(lines[1]) == 7 && UI.SymbolLine == 3 && lines[2][0];
  for (uint8_t i = 2; i < 8; i++)
    if (strlen(lines[i]) > 10) basic = 0;
  if (!basic) {
    plain();
    return;
  }
  title = (Check.Type & TYPE_NPN) ? "NPN" : "PNP";
  UI.SymbolLine = 0;
  show(COMP_BJT);
}

void T4_Finish(void)
{
  if (!capturing) return;
  capturing = 0;
  uint8_t type = Check.Found;
  if (type == COMP_ERROR) {
    /* Keep what was measured before the discharge failed. */
    plain();
    Display_NextLine();
    Show_Error();
    return;
  }

  if (type == COMP_BJT)
    bjt();
  else if (lines[4][0])
    plain();            /* the diagrams have room for three lines of values */
  else if (type == COMP_NONE) {
    title = "No component";
    value = Cfg.OP_Mode & OP_AUTOHOLD ? "Press TEST" : "Probing...";
    show(COMP_NONE);
  } else if (type == COMP_DIODE) {
    char *s = strchr(lines[1], 0) - 1;
    if (*s == ' ') *s = 0;
    if (Check.Diodes == 2) {
      title = "2 Diodes";
      value = lines[1] + 3;     /* without the label "Vf" */
      show(CARD_DIODES);
    } else {
      title = "Diode";
      show(COMP_DIODE);
    }
  } else if (type == COMP_CAPACITOR) {
    title = "Capacitor";
    show(type);
  } else {
    /* The stock inductor test appends an H reading to the resistance. */
    if (strchr(lines[1], 'H')) type = COMP_INDUCTOR;
    title = type == COMP_INDUCTOR ? "Inductor" : "Resistor";
    show(type);
  }
}
