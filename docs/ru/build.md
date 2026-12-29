---
icon: lucide/hammer
---

# Сборка прошивки

Собирать прошивку самостоятельно стоит, если вам нужны оба языка сразу, другие настройки или собственные изменения. Тестер для этого не нужен: экраны можно посмотреть в симуляторе.

## 1. Установите инструменты

Понадобятся Git, GNU Make и компилятор AVR из Arduino версии 7.3.0-atmel3.6.1-arduino7. С ним файлы получаются такими же, как у нас, байт в байт. Этот компилятор устанавливает [Arduino CLI](https://docs.arduino.cc/arduino-cli/installation), сама среда Arduino IDE не нужна.

**Ubuntu и Debian:**

```sh
sudo apt install git make curl
mkdir -p ~/.local/bin
curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR=~/.local/bin sh
export PATH="$HOME/.local/bin:$HOME/.arduino15/packages/arduino/tools/avr-gcc/7.3.0-atmel3.6.1-arduino7/bin:$PATH"
```

**macOS:** если установлен [Homebrew](https://brew.sh/), выполните команды ниже. На Mac с процессором Apple компилятору нужна ещё и Rosetta: `softwareupdate --install-rosetta`.

```sh
xcode-select --install
brew install arduino-cli
export PATH="$HOME/Library/Arduino15/packages/arduino/tools/avr-gcc/7.3.0-atmel3.6.1-arduino7/bin:$PATH"
```

**Windows:** собирайте в [WSL](https://learn.microsoft.com/windows/wsl/install), то есть в Linux внутри Windows. Выполните `wsl --install` в PowerShell от имени администратора, перезагрузите компьютер и откройте Ubuntu. Дальше выполняйте там шаги для Ubuntu. Этого ещё никто не пробовал.

Строка с `export` действует только в этом терминале, поэтому в новом её нужно повторить. Теперь установите компилятор, команды одинаковы для всех систем:

```sh
arduino-cli core update-index
arduino-cli core install arduino:avr@1.8.8
avr-gcc --version
```

Последняя команда должна показать **7.3.0**.

## 2. Соберите прошивку по умолчанию

```sh
git clone --depth 1 https://github.com/KapJI/component-tester.git
cd component-tester/Firmware/T4-Classic
make ComponentTester.hex ComponentTester.eep
avr-size -C --mcu=atmega328p ComponentTester
```

Последняя команда показывает, сколько памяти занимает прошивка. Файлы лежат в той же папке:

| Файл | Что это |
| --- | --- |
| `ComponentTester.hex` | Прошивка для flash-памяти |
| `ComponentTester.eep` | Её тексты, таблицы и настройки по умолчанию для EEPROM |
| `ComponentTester` | Программа с символами для симулятора и `avr-size` |

`ComponentTester.hex` и `ComponentTester.eep` используются только вместе, поэтому всегда записывайте оба файла от одной сборки.

Чтобы проверить компилятор, вычислите контрольную сумму командой `sha256sum ComponentTester.hex`, а в macOS — `shasum -a 256 ComponentTester.hex`. Без изменений в коде она такая же, как в [README прошивки](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#build).

## 3. Выберите язык

Откройте в текстовом редакторе `config.h` из той же папки и найдите `UI_ENGLISH`. Оставьте включённой только одну из следующих строк. Перед остальными должно стоять `//`:

| Язык на тестере | Включённая строка |
| --- | --- |
| Английский | `#define UI_ENGLISH` |
| Русский | `#define UI_RUSSIAN` |
| Оба, с пунктом **Язык** в меню | `#define UI_ENGLISH_RUSSIAN` |

После каждого изменения снова выполняйте `make ComponentTester.hex ComponentTester.eep`. Обе сборки с русским пока проверены только в симуляторе. Остальные языки в списке остались от ComponentTester 1.57m. Им нужен другой шрифт, новые экраны в них на английском, и мы их не проверяем.

## 4. Измените настройки

Большинство настроек находится в `config.h`, над каждой есть пояснение на английском. Чтобы включить настройку, уберите `//`, чтобы выключить — добавьте. В английской сборке по умолчанию свободно около 1300 байт flash-памяти, а в русской — около 760. Если сборка не помещается, `make` останавливается с ошибкой, так что включить всё сразу не получится. Вот некоторые полезные настройки и их размер в английской сборке:

| Настройка | Что она делает | Flash |
| --- | --- | --- |
| `UI_COMMA` | Десятичная запятая вместо точки | 0 |
| `R_MULTIOFFSET` | Отдельная поправка сопротивления для каждой пары контактов | +250 байт |
| `CAP_MULTIOFFSET` | Отдельная поправка ёмкости для каждой пары контактов | +150 байт |
| `SW_C_VLOSS` | Потеря напряжения у конденсаторов | +360 байт |
| `SW_ESR_TOOL` | Измерение ESR в меню | +180 байт |
| `SW_R_E24_5_T` | Ближайшие значения из ряда E24 для резистора, на текстовом экране | +1130 байт |
| `UI_TERMINUS_VALUES` | Сглаженные крупные цифры, включено по умолчанию | −510 байт, если выключить |
| `SW_MONITOR_RCL` | [RCL-монитор](rcl-monitor.md), включён по умолчанию | −490 байт, если выключить |
| `SW_OPTO_COUPLER` | Проверка оптронов, включена по умолчанию | −870 байт, если выключить |
| `SW_IR_RECEIVER` | Проверка инфракрасных пультов, включена по умолчанию | −2370 байт, если выключить |

Наши тесты охватывают только некоторые сочетания. Они перечислены в [README прошивки](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#check).

**С другим языком или другими настройками калибровка может оказаться в другом месте** EEPROM. Тогда тестер не примет старую копию EEPROM. После установки такой сборки снова [откалибруйте тестер](adjust.md). Для сборок по умолчанию калибровку можно и [перенести](move-calibration.md).

Настройки платы, например выводы дисплея, находятся в `config_328.h`. По умолчанию они подходят для [поддерживаемой платы](board.md). Расположение элементов на графических экранах описано в `T4.inc`. О шрифтах и символах написано в [README прошивки](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md).

## 5. Проверьте сборку

Симулятор запускает собранную прошивку с готовыми показаниями и сохраняет экраны как картинки. Им можно [проверить сборку со своими настройками](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#simulate-the-lcd). Пример может закончиться ошибкой и потому, что ваша настройка меняет экран, тогда посмотрите на картинку.

`check.sh` собирает 17 вариантов прошивки и [запускает все тесты](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/README.md#check). Он сам переключает настройки, поэтому работает только с английской конфигурацией по умолчанию. Запускайте его до изменения настроек.

Для обоих нужен [Node.js](https://nodejs.org/) 24, а для `check.sh` ещё `zip`, `unzip` и [uv](https://docs.astral.sh/uv/).

Настоящие измерения они не проверяют, поэтому потом сравните на тестере несколько деталей с известными номиналами.

## 6. Установите сборку

Сначала [проверьте плату](board.md). Затем действуйте по странице [Установка прошивки](install.md), но пропустите шаг 2 и выполняйте команды в папке со своими двумя файлами. **Не пропускайте резервную копию.**

WSL не видит программатор, поэтому скопируйте оба файла в папку Windows и запускайте AVRDUDE там, в PowerShell:

```sh
mkdir -p /mnt/c/component-tester
cp ComponentTester.hex ComponentTester.eep /mnt/c/component-tester
```
