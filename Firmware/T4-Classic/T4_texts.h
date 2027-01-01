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
  #define BOTH(english, russian)  english "\0" russian
  #define TEXT(english, russian)  T4_Text(BOTH(english, russian))
#elif defined (UI_RUSSIAN) || defined (UI_RUSSIAN_2)
  #define BOTH(english, russian)  russian
  #define TEXT(english, russian)  russian
#else
  #define BOTH(english, russian)  english
  #define TEXT(english, russian)  english
#endif

/* 8x8 font, up to 16 characters */
#define TEXT_PROBING      TEXT("Probing...", "Тестирование...")
#define TITLE_BATTERY_LOW BOTH("Battery low", "Низкий заряд")
#define TITLE_REMOVE      BOTH("Remove part", "Извлеките деталь")
#define TEXT_CAP_TEST     TEXT("Capacitance...", "Тест ёмкости...")
#ifdef UI_ENGLISH_RUSSIAN
  /* main.c needs it too, and the linker doesn't merge texts with a translation */
  extern const char NoneText[];
  #define TEXT_NONE       T4_Text(NoneText)
#else
  #define TEXT_NONE       TEXT("No component", "Детали нет")
#endif
#define TEXT_PRESS_TEST   TEXT("Press TEST", "Нажмите ТЕСТ")   /* its last word is a button */
#define TEXT_RETRY        TEXT("Auto retry", "Автоповтор")
#define TEXT_MENU         TEXT("Twice for menu", "Дважды для меню")
#define TITLE_RESISTOR    BOTH("Resistor", "Резистор")
#define TITLE_2_RESISTORS BOTH("2 Resistors", "2 резистора")
#define TEXT_TOTAL        TEXT("Total", "Общее")     /* resistance, five characters */
#define TITLE_CAPACITOR   BOTH("Capacitor", "Конденсатор")
#define TITLE_INDUCTOR    BOTH("Inductor", "Катушка")
#define TITLE_DIODE       BOTH("Diode", "Диод")
#define TITLE_2_DIODES    BOTH("2 Diodes", "2 диода")
#define TITLE_MONITOR     BOTH("RCL Monitor", "RCL-монитор")

/* The check of the EEPROM comes before the language is loaded, so a build with
 * both languages needs only the English texts. */
#if defined (UI_RUSSIAN) || defined (UI_RUSSIAN_2)
  #define TITLE_MISMATCH  "Ошибка EEPROM"
  #define TEXT_WRITE      "Запишите"
  #define TEXT_EEP        "файл .eep"
#else
  #define TITLE_MISMATCH  "EEPROM mismatch"
  #define TEXT_WRITE      "Flash the"
  #define TEXT_EEP        ".eep file"
#endif

/* 6x8 font. It has only the letters used here. Those that look like latin
 * ones are latin: D, I, S, a, e, o and p. */
#define SMALL_LEAK        TEXT("Leak ", "Утeчкa ")
#define SMALL_REVERSE     TEXT("Leak ", "Ioбp ")   /* diode, next to its capacitance */
#define SMALL_LOSS        TEXT("Loss ", "Пoтepи ")
#define SMALL_LOW_CURRENT TEXT("mV at 10\x05" "A", "mV пpи 10\x05" "A")
#define SMALL_SYMMETRICAL TEXT("D and S alike", "D и S paвны")
