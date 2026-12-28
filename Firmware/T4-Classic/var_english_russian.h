/*
 * SPDX-License-Identifier: EUPL-1.2
 * Copyright (c) 2026 Ruslan Sayfutdinov
 *
 * English and Russian texts for one firmware with both. They are Windows-1251 in
 * the firmware, and taken from var_english.h by Markus Reschke and var_russian.h
 * by indman@EEVblog.
 */

#if defined (UI_ENGLISH_RUSSIAN)

  /* Each text is followed by its translation. EEText() selects one of them.
   * Texts that the T4 cards replace are left out, since the EEPROM is almost
   * full. */
  const unsigned char Timeout_str[] MEM_TYPE = "Timeout\0" "Время истекло!";
  const unsigned char Done_str[] MEM_TYPE = "done!\0" "Готово!";
  const unsigned char Select_str[] MEM_TYPE = "Select\0" "Режим";
  const unsigned char Adjustment_str[] MEM_TYPE = "Adjustment\0" "Корректировка";
  const unsigned char Save_str[] MEM_TYPE = "Save\0" "Сохранить";
  const unsigned char Load_str[] MEM_TYPE = "Load\0" "Загрузить";
  const unsigned char Show_str[] MEM_TYPE = "Show Values\0" "Данные";
  const unsigned char Remove_str[] MEM_TYPE = "Remove\0" "Разомкните";
  const unsigned char Create_str[] MEM_TYPE = "Create\0" "Замкните";
  const unsigned char ShortCircuit_str[] MEM_TYPE = "Short Circuit!\0" "контакты 1-2-3!";
  const unsigned char DischargeFailed_str[] MEM_TYPE = "Battery?\0" "Батарея?";
  const unsigned char Error_str[] MEM_TYPE = "Error!\0" "Ошибка!";
  const unsigned char Exit_str[] MEM_TYPE = "Exit\0" "Выход";
  const unsigned char Checksum_str[] MEM_TYPE = "Checksum\0" "Контр.сумма";
  const unsigned char Thyristor_str[] MEM_TYPE = "SCR\0" "Тиристор";
  const unsigned char Triac_str[] MEM_TYPE = "Triac\0" "Симистор";
  #define BYE_TEXT "Bye!\0" "До свидания!"      /* also for EEPROM check */
  const unsigned char Bye_str[] MEM_TYPE = BYE_TEXT;
  const unsigned char Hertz_str[] MEM_TYPE = "Hz\0" "Гц";

  #ifdef SW_SELFTEST
    const unsigned char Selftest_str[] MEM_TYPE = "Test\0" "Самопроверка";
  #endif

  #if ! defined (BAT_NONE) && ! defined (UI_BATTERY)
    const unsigned char Battery_str[] MEM_TYPE = "Bat\0" "Бат";
    const unsigned char OK_str[] MEM_TYPE = "ok\0" "OK";
    const unsigned char Weak_str[] MEM_TYPE = "weak\0" "слабая";
    const unsigned char Low_str[] MEM_TYPE = "low\0" "разряд";
  #endif

  #ifdef BAT_EXT_UNMONITORED
    const unsigned char External_str[] MEM_TYPE = "ext\0" "внешняя";
  #endif

  #if defined (SW_PWM_SIMPLE) || defined (SW_PWM_PLUS)
    const unsigned char PWM_str[] MEM_TYPE = "PWM\0" "ШИМ";
  #endif

  #ifdef SW_SQUAREWAVE
    const unsigned char SquareWave_str[] MEM_TYPE = "Square Wave\0" "Генератор";
  #endif

  #ifdef SW_CONTRAST
    const unsigned char Contrast_str[] MEM_TYPE = "Contrast\0" "Контраст";
  #endif

  #if defined (SW_IR_RECEIVER) || defined (HW_IR_RECEIVER)
    const unsigned char IR_Detector_str[] MEM_TYPE = "IR detector\0" "ИК-приёмник";
  #endif

  #ifdef SW_IR_TRANSMITTER
    const unsigned char IR_Transmitter_str[] MEM_TYPE = "IR RC\0" "ИК передатчик";
    const unsigned char IR_Send_str[] MEM_TYPE = "sending...\0" "Код.посылка...";
  #endif

  #ifdef SW_OPTO_COUPLER
    const unsigned char OptoCoupler_str[] MEM_TYPE = "Opto Coupler\0" "Оптрон";
    const unsigned char None_str[] MEM_TYPE = "None\0" "не найден!";
  #endif

  #ifdef VAR_START_STR
    const unsigned char Start_str[] MEM_TYPE = "Start\0" "Старт";
  #endif

  #ifdef SW_SERVO
    const unsigned char Servo_str[] MEM_TYPE = "Servo\0" "Сервопривод";
    const unsigned char Sweep_str[] MEM_TYPE = "<->\0" "<->";
  #endif

  #ifdef SW_CAP_LEAKAGE
    const unsigned char CapLeak_str[] MEM_TYPE = "Cap Leakage\0" "Ток утечки С";
    const unsigned char CapCharge_str[] MEM_TYPE = "Charging\0" "Заряд";
    const unsigned char CapHigh_str[] MEM_TYPE = "Rl\0" "Rl";
    const unsigned char CapLow_str[] MEM_TYPE = "Rh\0" "Rh";
    const unsigned char CapDischarge_str[] MEM_TYPE = "Discharging\0" "Разряд";
  #endif

  #ifdef SW_MONITOR_R
    const unsigned char Monitor_R_str[] MEM_TYPE = "R Monitor\0" "R-монитор";
  #endif

  #ifdef SW_MONITOR_C
    const unsigned char Monitor_C_str[] MEM_TYPE = "C Monitor\0" "C-монитор";
  #endif

  #ifdef SW_MONITOR_L
    const unsigned char Monitor_L_str[] MEM_TYPE = "L Monitor\0" "L-монитор";
  #endif

  #ifdef SW_MONITOR_RCL
    const unsigned char Monitor_RCL_str[] MEM_TYPE = "RCL Monitor\0" "RCL-монитор";
  #endif

  #ifdef SW_MONITOR_RL
    const unsigned char Monitor_RL_str[] MEM_TYPE = "RL Monitor\0" "RL-монитор";
  #endif

  #ifdef SW_POWER_OFF
    const unsigned char PowerOff_str[] MEM_TYPE = "Off\0" "Выключить";
  #endif

  #ifdef SW_ONEWIRE_SCAN
    const unsigned char OneWire_Scan_str[] MEM_TYPE = "OneWire Scan\0" "1-Wire детект";
    const unsigned char Bus_str[] MEM_TYPE = "Bus\0" "Шина";
  #endif

  #ifdef SW_CONTINUITY_CHECK
    const unsigned char ContinuityCheck_str[] MEM_TYPE = "Continuity\0" "Звук.прозвонка";
  #endif

  #ifdef SW_FONT_TEST
    const unsigned char FontTest_str[] MEM_TYPE = "Font\0" "Шрифт";
  #endif

  #ifdef SW_SYMBOL_TEST
    const unsigned char SymbolTest_str[] MEM_TYPE = "Symbols\0" "Символы";
  #endif

  #ifdef UI_KEY_HINTS
    const unsigned char Menu_or_Test_str[] MEM_TYPE = "<Menu Test>\0" "<Меню Тест>";
  #endif

  #if defined (HW_ZENER) || defined (HW_PROBE_ZENER)
    const unsigned char Zener_str[] MEM_TYPE = "Zener\0" "Вольтметр";
  #endif

  #if defined (HW_ZENER) && ! defined (ZENER_UNSWITCHED)
    const unsigned char Min_str[] MEM_TYPE = "Min\0" "Мин.";
  #endif

  #ifdef HW_FREQ_COUNTER
    const unsigned char FreqCounter_str[] MEM_TYPE = "Freq. Counter\0" "Частотомер";
  #endif

  #ifdef HW_FREQ_COUNTER_EXT
    const unsigned char CounterChannel_str[] MEM_TYPE = "Ch\0" "Вх.канал:";
    const unsigned char FreqInput_str[] MEM_TYPE = "BNC\0" "BNC";
    const unsigned char LF_Crystal_str[] MEM_TYPE = "LF crystal\0" "НЧ кварц";
    const unsigned char HF_Crystal_str[] MEM_TYPE = "HF crystal\0" "ВЧ кварц";
  #endif

  #ifdef HW_RING_TESTER
    const unsigned char RingTester_str[] MEM_TYPE = "Ring Tester\0" "Тест LOPT/FBT";
  #endif

  #ifdef HW_EVENT_COUNTER
    const unsigned char EventCounter_str[] MEM_TYPE = "Event Counter\0" "Счетчик";
    const unsigned char Count_str[] MEM_TYPE = "Count\0" "Подсчет";
    const unsigned char Time_str[] MEM_TYPE = "Time\0" "Время";
    const unsigned char Events_str[] MEM_TYPE = "Events\0" "События";
    const unsigned char Stop_str[] MEM_TYPE = "Stop\0" "Стоп";
  #endif

  #ifdef HW_LC_METER
    const unsigned char LC_Meter_str[] MEM_TYPE = "LC Meter\0" "LC-метр";
    const unsigned char Adjusting_str[] MEM_TYPE = "adjusting...\0" "настройка...";
  #endif

  #ifdef HW_LOGIC_PROBE
    const unsigned char LogicProbe_str[] MEM_TYPE = "Logic Probe\0" "Лог.пробник";
  #endif

  #ifdef SW_ENCODER
    const unsigned char Encoder_str[] MEM_TYPE = "Rotary Encoder\0" "Энкодер";
    const unsigned char TurnRight_str[] MEM_TYPE = "Turn right!\0" "Направо!";
  #endif

  #ifdef HW_TOUCH
    const unsigned char TouchSetup_str[] MEM_TYPE = "Touch Setup\0" "Настр.сенсора";
  #endif

  #ifdef HW_FLASHLIGHT
    const unsigned char Flashlight_str[] MEM_TYPE = "Flashlight\0" "Фонарик";
  #endif

  #ifdef SW_PHOTODIODE
    const unsigned char Photodiode_str[] MEM_TYPE = "Photodiode\0" "Фотодиод";
    const unsigned char NoBias_str[] MEM_TYPE = "no\0" "Ip_no";
    const unsigned char ReverseBias_str[] MEM_TYPE = "rev\0" "Ip_rev";
  #endif

  #ifdef SW_DIODE_LED
    const unsigned char Diode_LED_str[] MEM_TYPE = "Diode/LED\0" "Диод/LED";
  #endif

  #ifdef SW_METER_5VDC
    const unsigned char Meter_5VDC_str[] MEM_TYPE = "5V-Meter\0" "5V-вольтметр";
  #endif

  #ifdef UI_SERIAL_COMMANDS
    const unsigned char Failed1_str[] MEM_TYPE = "No component\0" "Детали нет";
    const unsigned char Failed2_str[] MEM_TYPE = "found!\0" "или повреждена";
  #endif

  /* keep this one at the end, it gets the lowest address, see EEText() */
  const unsigned char Language_str[] MEM_TYPE = "Language\0" "Язык";

#endif
