/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 */

/* Texts of the T4 cards that are not stored in the EEPROM. The encoding of this
 * file is Windows-1251, like var_russian.h. Languages without texts here use the
 * English ones. */

#if defined (UI_RUSSIAN) || defined (UI_RUSSIAN_2)

  /* 8x8 font, up to 16 characters */
  #define TEXT_PROBING      "Тестирование..."
  #define TEXT_CAP_TEST     "Тест ёмкости"
  #define TEXT_NONE         "Детали нет"
  #define TEXT_PRESS_TEST   "Нажмите TEST"
  #define TEXT_RESISTOR     "Резистор"
  #define TEXT_CAPACITOR    "Конденсатор"
  #define TEXT_INDUCTOR     "Катушка"
  #define TEXT_DIODE        "Диод"
  #define TEXT_2_DIODES     "2 диода"
  #define TEXT_MONITOR      "RCL-монитор"
  #define TEXT_MISMATCH     "Ошибка EEPROM"
  #define TEXT_WRITE_EEP    "Запишите .eep"

  /* 6x8 font. It has only the letters used here. Those that look like latin
   * ones are latin: D, I, S, a, e, o and p. */
  #define SMALL_LEAK        "Утeчкa "
  #define SMALL_REVERSE     "Ioбp "     /* diode, next to its capacitance */
  #define SMALL_LOSS        "Пoтepи "
  #define SMALL_LOW_CURRENT "mV пpи 10\x05" "A"
  #define SMALL_SYMMETRICAL "D и S paвны"

#else

  /* 8x8 font, up to 16 characters */
  #define TEXT_PROBING      "Probing..."
  #define TEXT_CAP_TEST     "Capacitor test"
  #define TEXT_NONE         "No component"
  #define TEXT_PRESS_TEST   "Press TEST"
  #define TEXT_RESISTOR     "Resistor"
  #define TEXT_CAPACITOR    "Capacitor"
  #define TEXT_INDUCTOR     "Inductor"
  #define TEXT_DIODE        "Diode"
  #define TEXT_2_DIODES     "2 Diodes"
  #define TEXT_MONITOR      "RCL Monitor"
  #define TEXT_MISMATCH     "EEPROM mismatch"
  #define TEXT_WRITE_EEP    "Flash .eep file"

  /* 6x8 font */
  #define SMALL_LEAK        "Leak "
  #define SMALL_REVERSE     "Leak "
  #define SMALL_LOSS        "Loss "
  #define SMALL_LOW_CURRENT "mV at 10\x05" "A"
  #define SMALL_SYMMETRICAL "D and S alike"

#endif
