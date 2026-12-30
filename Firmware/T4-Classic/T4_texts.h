/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

/* Texts of the T4 cards that are not stored in the EEPROM. The compiler
 * converts them to Windows-1251, like those of var_russian.h. Languages without
 * texts here use the English ones. */

#if defined (UI_RUSSIAN) || defined (UI_RUSSIAN_2) || defined (UI_ENGLISH_RUSSIAN)
_Static_assert(sizeof "Я" == 2,
  "Russian texts need -fexec-charset=CP1251, see Makefile");
#endif

#if defined (UI_ENGLISH_RUSSIAN)
  const char *T4_Text(const char *s);
  #define TEXT(english, russian)  T4_Text(english "\0" russian)
#elif defined (UI_RUSSIAN) || defined (UI_RUSSIAN_2)
  #define TEXT(english, russian)  russian
#else
  #define TEXT(english, russian)  english
#endif

/* 8x8 font, up to 16 characters */
#define TEXT_PROBING      TEXT("Probing...", "Тестирование...")
#define TEXT_BATTERY_LOW  TEXT("Battery low", "Низкий заряд")
#define TEXT_CAP_TEST     TEXT("Capacitance...", "Тест ёмкости...")
#define TEXT_NONE         TEXT("No component", "Детали нет")
#define TEXT_PRESS_TEST   TEXT("Press TEST", "Нажмите ТЕСТ")   /* its last word is a button */
#define TEXT_RETRY        TEXT("Auto retry", "Автоповтор")
#define TEXT_MENU         TEXT("Twice for menu", "Дважды для меню")
#define TEXT_RESISTOR     TEXT("Resistor", "Резистор")
#define TEXT_2_RESISTORS  TEXT("2 Resistors", "2 резистора")
#define TEXT_TOTAL        TEXT("Total", "Общее")     /* resistance, five characters */
#define TEXT_CAPACITOR    TEXT("Capacitor", "Конденсатор")
#define TEXT_INDUCTOR     TEXT("Inductor", "Катушка")
#define TEXT_DIODE        TEXT("Diode", "Диод")
#define TEXT_2_DIODES     TEXT("2 Diodes", "2 диода")
#define TEXT_MONITOR      TEXT("RCL Monitor", "RCL-монитор")
#define TEXT_MISMATCH     TEXT("EEPROM mismatch", "Ошибка EEPROM")
#define TEXT_WRITE_EEP    TEXT("Flash .eep file", "Запишите .eep")

/* 6x8 font. It has only the letters used here. Those that look like latin
 * ones are latin: D, I, S, a, e, o and p. */
#define SMALL_LEAK        TEXT("Leak ", "Утeчкa ")
#define SMALL_REVERSE     TEXT("Leak ", "Ioбp ")   /* diode, next to its capacitance */
#define SMALL_LOSS        TEXT("Loss ", "Пoтepи ")
#define SMALL_LOW_CURRENT TEXT("mV at 10\x05" "A", "mV пpи 10\x05" "A")
#define SMALL_SYMMETRICAL TEXT("D and S alike", "D и S paвны")
