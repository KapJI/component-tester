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
   * The English text ends at the first Russian letter. If the translation starts
   * with another character, the English text needs a \0 at the end.
   * Texts that the T4 cards replace are left out, since the EEPROM is almost
   * full. */
  const unsigned char Timeout_str[] MEM_TYPE = "Timeout" "Время истекло!";
  const unsigned char Done_str[] MEM_TYPE = "done!" "Готово!";
  const unsigned char Select_str[] MEM_TYPE = "Select" "Меню";
  const unsigned char Adjustment_str[] MEM_TYPE = "Adjustment" "Калибровка";
  const unsigned char Save_str[] MEM_TYPE = "Save" "Сохранить";
  const unsigned char Load_str[] MEM_TYPE = "Load" "Загрузить";
  const unsigned char Show_str[] MEM_TYPE = "Show Values" "Значения";
  const unsigned char Remove_str[] MEM_TYPE = "Remove" "Разомкните";
  const unsigned char Create_str[] MEM_TYPE = "Create" "Замкните";
  const unsigned char ShortCircuit_str[] MEM_TYPE = "Short Circuit!" "контакты 1-2-3!";
  const unsigned char DischargeFailed_str[] MEM_TYPE = "Battery?" "Батарея?";
  const unsigned char Error_str[] MEM_TYPE = "Error!" "Ошибка!";
  const unsigned char Exit_str[] MEM_TYPE = "Exit" "Выход";
  #ifdef VAR_PROFILE_NAMES
  const unsigned char Profile1_str[] MEM_TYPE = "Socket" "Панелька";
  const unsigned char Profile2_str[] MEM_TYPE = "Leads" "Щупы";
  #endif
  const unsigned char Checksum_str[] MEM_TYPE = "Checksum" "Контр.сумма";
  const unsigned char Thyristor_str[] MEM_TYPE = "SCR" "Тиристор";
  const unsigned char Triac_str[] MEM_TYPE = "Triac" "Симистор";
  const unsigned char Bye_str[] MEM_TYPE = "Bye!" "До свидания!";
  const unsigned char Hertz_str[] MEM_TYPE = "Hz" "Гц";

  #ifdef SW_SELFTEST
    const unsigned char Selftest_str[] MEM_TYPE = "Test" "Самопроверка";
  #endif

  #if ! defined (BAT_NONE) && ! defined (UI_BATTERY)
    const unsigned char Battery_str[] MEM_TYPE = "Bat" "Бат";
    const unsigned char OK_str[] MEM_TYPE = "ok\0" "OK";
    const unsigned char Weak_str[] MEM_TYPE = "weak" "слабая";
    const unsigned char Low_str[] MEM_TYPE = "low" "разряд";
  #endif

  #ifdef BAT_EXT_UNMONITORED
    const unsigned char External_str[] MEM_TYPE = "ext" "внешняя";
  #endif

  #if defined (SW_PWM_SIMPLE) || defined (SW_PWM_PLUS)
    const unsigned char PWM_str[] MEM_TYPE = "PWM" "ШИМ";
  #endif

  #ifdef SW_SQUAREWAVE
    const unsigned char SquareWave_str[] MEM_TYPE = "Square Wave" "Генератор";
  #endif

  #ifdef SW_CONTRAST
    const unsigned char Contrast_str[] MEM_TYPE = "Contrast" "Контраст";
  #endif

  #if defined (SW_IR_RECEIVER) || defined (HW_IR_RECEIVER)
    const unsigned char IR_Detector_str[] MEM_TYPE = "IR detector" "ИК-приёмник";
  #endif

  #ifdef SW_IR_TRANSMITTER
    const unsigned char IR_Transmitter_str[] MEM_TYPE = "IR RC" "ИК передатчик";
    const unsigned char IR_Send_str[] MEM_TYPE = "sending..." "Код.посылка...";
  #endif

  #ifdef SW_OPTO_COUPLER
    const unsigned char OptoCoupler_str[] MEM_TYPE = "Opto Coupler" "Оптрон";
    const unsigned char None_str[] MEM_TYPE = "None" "не найден!";
  #endif

  #ifdef VAR_START_STR
    const unsigned char Start_str[] MEM_TYPE = "Start" "Старт";
  #endif

  #ifdef SW_SERVO
    const unsigned char Servo_str[] MEM_TYPE = "Servo" "Сервопривод";
    const unsigned char Sweep_str[] MEM_TYPE = "<->\0" "<->";
  #endif

  #ifdef SW_CAP_LEAKAGE
    const unsigned char CapLeak_str[] MEM_TYPE = "Cap Leakage" "Ток утечки С";
    const unsigned char CapCharge_str[] MEM_TYPE = "Charging" "Заряд";
    const unsigned char CapHigh_str[] MEM_TYPE = "Rl\0" "Rl";
    const unsigned char CapLow_str[] MEM_TYPE = "Rh\0" "Rh";
    const unsigned char CapDischarge_str[] MEM_TYPE = "Discharging" "Разряд";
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
    const unsigned char PowerOff_str[] MEM_TYPE = "Off" "Выключить";
  #endif

  #ifdef SW_ONEWIRE_SCAN
    const unsigned char OneWire_Scan_str[] MEM_TYPE = "OneWire Scan\0" "1-Wire детект";
    const unsigned char Bus_str[] MEM_TYPE = "Bus" "Шина";
  #endif

  #ifdef SW_CONTINUITY_CHECK
    const unsigned char ContinuityCheck_str[] MEM_TYPE = "Continuity" "Звук.прозвонка";
  #endif

  #ifdef SW_FONT_TEST
    const unsigned char FontTest_str[] MEM_TYPE = "Font" "Шрифт";
  #endif

  #ifdef SW_SYMBOL_TEST
    const unsigned char SymbolTest_str[] MEM_TYPE = "Symbols" "Символы";
  #endif

  #ifdef UI_KEY_HINTS
    const unsigned char Menu_or_Test_str[] MEM_TYPE = "<Menu Test>\0" "<Меню Тест>";
  #endif

  #if defined (HW_ZENER) || defined (HW_PROBE_ZENER)
    const unsigned char Zener_str[] MEM_TYPE = "Zener" "Вольтметр";
  #endif

  #if defined (HW_ZENER) && ! defined (ZENER_UNSWITCHED)
    const unsigned char Min_str[] MEM_TYPE = "Min" "Мин.";
  #endif

  #ifdef HW_FREQ_COUNTER
    const unsigned char FreqCounter_str[] MEM_TYPE = "Freq. Counter" "Частотомер";
  #endif

  #ifdef HW_FREQ_COUNTER_EXT
    const unsigned char CounterChannel_str[] MEM_TYPE = "Ch" "Вх.канал:";
    const unsigned char FreqInput_str[] MEM_TYPE = "BNC\0" "BNC";
    const unsigned char LF_Crystal_str[] MEM_TYPE = "LF crystal" "НЧ кварц";
    const unsigned char HF_Crystal_str[] MEM_TYPE = "HF crystal" "ВЧ кварц";
  #endif

  #ifdef HW_RING_TESTER
    const unsigned char RingTester_str[] MEM_TYPE = "Ring Tester" "Тест LOPT/FBT";
  #endif

  #ifdef HW_EVENT_COUNTER
    const unsigned char EventCounter_str[] MEM_TYPE = "Event Counter" "Счетчик";
    const unsigned char Count_str[] MEM_TYPE = "Count" "Подсчет";
    const unsigned char Time_str[] MEM_TYPE = "Time" "Время";
    const unsigned char Events_str[] MEM_TYPE = "Events" "События";
    const unsigned char Stop_str[] MEM_TYPE = "Stop" "Стоп";
  #endif

  #ifdef HW_LC_METER
    const unsigned char LC_Meter_str[] MEM_TYPE = "LC Meter\0" "LC-метр";
    const unsigned char Adjusting_str[] MEM_TYPE = "adjusting..." "настройка...";
  #endif

  #ifdef HW_LOGIC_PROBE
    const unsigned char LogicProbe_str[] MEM_TYPE = "Logic Probe" "Лог.пробник";
  #endif

  #ifdef SW_ENCODER
    const unsigned char Encoder_str[] MEM_TYPE = "Rotary Encoder" "Энкодер";
    const unsigned char TurnRight_str[] MEM_TYPE = "Turn right!" "Направо!";
  #endif

  #ifdef HW_TOUCH
    const unsigned char TouchSetup_str[] MEM_TYPE = "Touch Setup" "Настр.сенсора";
  #endif

  #ifdef HW_FLASHLIGHT
    const unsigned char Flashlight_str[] MEM_TYPE = "Flashlight" "Фонарик";
  #endif

  #ifdef SW_PHOTODIODE
    const unsigned char Photodiode_str[] MEM_TYPE = "Photodiode" "Фотодиод";
    const unsigned char NoBias_str[] MEM_TYPE = "no\0" "Ip_no";
    const unsigned char ReverseBias_str[] MEM_TYPE = "rev\0" "Ip_rev";
  #endif

  #ifdef SW_DIODE_LED
    const unsigned char Diode_LED_str[] MEM_TYPE = "Diode/LED" "Диод/LED";
  #endif

  #ifdef SW_METER_5VDC
    const unsigned char Meter_5VDC_str[] MEM_TYPE = "5V-Meter\0" "5V-вольтметр";
  #endif

  #ifdef UI_SERIAL_COMMANDS
    const unsigned char Failed1_str[] MEM_TYPE = "No component" "Детали нет";
    const unsigned char Failed2_str[] MEM_TYPE = "found!" "или повреждена";
  #endif

  /* keep this one at the end, it gets the lowest address, see EEText() */
  const unsigned char Language_str[] MEM_TYPE = "Language" "Язык";

#endif
