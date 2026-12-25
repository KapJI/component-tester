/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

void LCD_CharPos(uint8_t x, uint8_t y);
void LCD_Char(unsigned char c);
void Show_Error(void);
/* Classic result screens for the 128x64 T4. Reuse Markus's numeric
 * formatting and measurement order. The other screens use the stock UI. */
#include <string.h>
static uint8_t pixels[6][128]; /* reused for the title and then the body */
static char lines[8][17];
static uint8_t capturing, cardShown, pinA, pinB;

/* Capture only single components and the anti-parallel diode case. The
 * caller selects the endpoints before the standard Show_* code writes
 * the existing, unit-scaled results. The 17th byte terminates each line. */

void T4_Begin(uint8_t a, uint8_t b)
{
  pinA = a;
  pinB = b;
  memset(lines, 0, sizeof lines);
  capturing = 1;
}

static void dot(uint8_t x, uint8_t y)
{
  if (x < 128 && y < 48) pixels[y >> 3][x] ^= 1 << (y & 7);
}

static void box(uint8_t x, uint8_t y, uint8_t w, uint8_t h)
{
  while (w--)
    for (uint8_t i = 0; i < h; i++)
      dot(x + w, y + i);
}

/* ST7565R fonts store vertical eight-pixel strips, low bit at top. */
static void glyph(uint8_t x, uint8_t y, uint8_t c, uint8_t tall)
{
  uint8_t id = tall ? pgm_read_byte(&TallTable[c]) : pgm_read_byte(&FontTable[c]);
  if (id == 255) return;
  const uint8_t *src = tall ? TallFont + 16 * (uint16_t)id : FontData + 8 * (uint16_t)id;
  for (uint8_t i = 0; i < (tall ? 16 : 8); i++) {
    uint8_t bits = pgm_read_byte(src + i);
    for (uint8_t j = 0; j < 8; j++, bits >>= 1)
      if (bits & 1) dot(x + (i & 7), y + (i & 8) + j);
  }
}

static void textAt(uint8_t x, uint8_t y, const char *s, uint8_t tall)
{
  while (*s && x <= 120) {
    glyph(x, y, *s++, tall);
    x += 8;
  }
}

static void centered(uint8_t y, const char *s, uint8_t tall)
{
  uint8_t len = strlen(s);
  while (len && s[len - 1] == ' ')
    len--;
  textAt(64 - 4 * len, y, s, tall);
}

static void sendPages(uint8_t page, uint8_t count)
{
  for (uint8_t i = 0; i < count; i++) {
    LCD_DotPos(0, page + i);
    for (uint8_t x = 0; x < 128; x++)
      LCD_Data(pixels[i][x]);
  }
}

static void terminal(uint8_t x, uint8_t y, uint8_t pin)
{
  box(x - 7, y, 14, 16);
  glyph(x - 4, y + 1, '1' + pin, 1);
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

static void pair(uint8_t kind)
{
  uint8_t a = 9 + 55 * pinA, b = 9 + 55 * pinB;
  uint8_t l = a < b ? a : b, r = a < b ? b : a, mid = (l + r) / 2;
  uint8_t y = 23;
  for (uint8_t i = 0; i < 3; i++)
    terminal(9 + 55 * i, 32, i);

  if (!lines[3][0] && lines[2][0] && strlen(lines[1]) + strlen(lines[2]) <= 15) {
    /* Keep short readings on a single line above the circuit. */
    uint8_t x = 60 - 4 * (strlen(lines[1]) + strlen(lines[2]));
    textAt(x, 6, lines[1], 0);
    textAt(x + 8 * (1 + strlen(lines[1])), 6, lines[2], 0);
  } else if (lines[3][0]) {
    /* Place the two secondary results side by side when they fit. */
    if (strlen(lines[2]) + strlen(lines[3]) <= 15) {
      centered(2, lines[1], 0);
      textAt(0, 12, lines[2], 0);
      textAt(128 - 8 * strlen(lines[3]), 12, lines[3], 0);
      y = 24;
    } else {
      centered(0, lines[1], 0);
      centered(8, lines[2], 0);
      centered(16, lines[3], 0);
      y = 27;
    }
  } else if (lines[2][0]) {
    centered(2, lines[1], 0);
    centered(11, lines[2], 0);
    y = 24;
  } else
    centered(2, lines[1], 1);

  box(l, y + 1, 1, 31 - y);
  box(r, y + 1, 1, 31 - y);
  uint8_t w = kind == COMP_CAPACITOR ? 3 : kind == COMP_DIODE ? 5 : 12;
  box(l, y, mid - w - l, 1);
  box(mid + w + 1, y, r - mid - w, 1);
  if (kind == COMP_RESISTOR || kind == COMP_INDUCTOR) {
    if (kind == COMP_INDUCTOR) {
      for (uint8_t i = 0; i < 4; i++) {
        uint8_t x = mid - 12 + 6 * i;
        box(x, y - 2, 1, 3);
        dot(x + 1, y - 3);
        box(x + 2, y - 4, 3, 1);
        dot(x + 5, y - 3);
      }
      box(mid + 12, y - 2, 1, 3);
    } else {
      box(mid - 12, y - 4, 25, 9);
      box(mid - 11, y - 3, 23, 7);
    }
  } else if (kind == COMP_DIODE)
    diode(mid, y, a < b);
  else {
    uint8_t h = y == 27 ? 3 : 4;
    box(mid - 3, y - h, 2, 2 * h + 1);
    box(mid + 2, y - h, 2, 2 * h + 1);
  }
}

static void diodeRow(uint8_t y, Diode_Type *d, const char *value)
{
  terminal(9, y, d->A);
  terminal(58, y, d->C);
  box(16, y + 7, 12, 1);
  diode(33, y + 7, 1);
  box(39, y + 7, 12, 1);
  textAt(72, y + 1, value, 1);
}

static void transistor(void)
{
  uint8_t npn = Check.Type & TYPE_NPN;
  terminal(7, 16, Semi.A);
  terminal(39, 2, Semi.B);
  terminal(39, 30, Semi.C);
  box(14, 23, 9, 1);
  box(23, 12, 2, 23);
  for (uint8_t i = 0; i < 7; i++) {
    dot(25 + i, 19 - i);
    dot(25 + i, 27 + i);
  }
  box(31, 7, 1, 6);  /* collector */
  box(31, 34, 1, 6); /* emitter */
  for (uint8_t i = 1; i <= 4; i++) {
    dot(npn ? 30 - i : 26, npn ? 32 : 28 + i);
    dot(npn ? 30 : 26 + i, npn ? 32 - i : 28);
  }
  glyph(15, 14, 'B', 0);
  glyph(21, 2, 'C', 0);
  glyph(21, 38, 'E', 0);
  uint8_t n = 2;
  while (n < 8 && lines[n][0])
    n++;
  uint8_t step = n <= 5 ? 14 : n == 6 ? 11 : 8;
  uint8_t y = (48 - (n - 3) * step - 8) / 2;
  for (uint8_t i = 2; i < n; i++, y += step)
    textAt(52 - 4 * (strlen(lines[i]) == 10), y, lines[i], 0);
  UI.SymbolLine = 0;
}

/* Show a text that is not stored in the EEPROM. */
void T4_Message(const char *s, uint8_t line)
{
  LCD_CharPos(1, line);
  while (*s)
    LCD_Char(*s++);
}

/* Show the captured text without a diagram. */
static void plain(void)
{
  for (uint8_t i = 0; i < 8; i++)
    if (lines[i][0])
      T4_Message(lines[i], i + 1);
}

void T4_Finish(void)
{
  if (!capturing) return;
  capturing = 0;
  uint8_t type = Check.Found;
  const char *title;
  if (type != COMP_BJT && lines[4][0]) {
    /* The diagrams have room for three lines of values. */
    plain();
    return;
  }
  if (type == COMP_ERROR) {
    /* Keep what was measured before the discharge failed. */
    plain();
    Display_NextLine();
    Show_Error();
    return;
  }
  if (type == COMP_BJT) {
    /* Leave exceptional pinouts, extra junctions and long values intact. */
    uint8_t basic = strlen(lines[1]) == 7 && UI.SymbolLine == 3 && lines[2][0];
    for (uint8_t i = 2; i < 8; i++)
      if (strlen(lines[i]) > 10) basic = 0;
    if (!basic) {
      plain();
      return;
    }
    title = (Check.Type & TYPE_NPN) ? "NPN" : "PNP";
  } else if (type == COMP_NONE)
    title = "No component";
  else if (type == COMP_DIODE)
    title = Check.Diodes == 2 ? "2 Diodes" : "Diode";
  else if (type == COMP_CAPACITOR)
    title = "Capacitor";
  else {
    /* The stock inductor test appends an H reading to the resistance. */
    if (strchr(lines[1], 'H')) type = COMP_INDUCTOR;
    title = type == COMP_INDUCTOR ? "Inductor" : "Resistor";
  }

  memset(pixels, 255, 256);
  centered(0, title, 1);
  sendPages(0, 2);
  memset(pixels, 0, sizeof pixels);
  if (type == COMP_NONE) {
    centered(10, Cfg.OP_Mode & OP_AUTOHOLD ? "Press TEST" : "Probing...", 0);
    for (uint8_t i = 0; i < 3; i++)
      terminal(9 + 55 * i, 32, i);
  } else if (type == COMP_BJT)
    transistor();
  else if (type == COMP_DIODE && Check.Diodes == 2) {
    /* The first voltage is prefixed by the English label "Vf ". */
    diodeRow(4, &Diodes[0], lines[1] + 3);
    diodeRow(28, &Diodes[1], lines[2]);
  } else
    pair(type);
  sendPages(2, 6);
  cardShown = 1;
}
