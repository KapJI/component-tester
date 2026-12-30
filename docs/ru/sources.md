---
icon: lucide/library
---

# Источники и авторы

ComponentTester+ — изменённая версия **ComponentTester 1.57m** Маркуса Решке. Здесь собраны исходные проекты и руководства к ним. Они описывают множество других тестеров и настроек, поэтому для LCR-T4 пользуйтесь этим руководством.

## Авторы

- **Маркус Фрейек** (Markus Frejek) создал исходный транзистор-тестер на AVR и в 2009 году представил его на [mikrocontroller.net](https://www.mikrocontroller.net/topic/131804).
- **Карл-Хайнц Кюббелер** (Karl-Heinz Kübbeler) развил его в проект [TransistorTester](https://github.com/kubi48/TransistorTester-source), известный также как k-firmware. Описание есть на [странице проекта](https://www.mikrocontroller.net/articles/AVR_Transistortester).
- **Маркус Решке** (Markus Reschke) написал ComponentTester, известный также как m-firmware, и ведёт архив [Transistortester Warehouse](https://github.com/madires/Transistortester-Warehouse). Этот репозиторий начался как его форк.

Экраны для LCR-T4, симулятор и это руководство появились в ComponentTester+. Все изменения есть [в истории](https://github.com/KapJI/component-tester/commits/main).

## Руководства

| Руководство | Языки |
| --- | --- |
| ComponentTester 1.57m, Маркус Решке | [английский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf), [немецкий](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/German/ctester-1.57m.pdf), [чешский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Czech/ctester-1.57m.pdf) |
| ComponentTester 1.50m, Маркус Решке | [русский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/ctester-1.50m.pdf), перевод indman |
| TransistorTester 1.13k, Карл-Хайнц Кюббелер | [английский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ttester-1.13k.pdf), [немецкий](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/German/ttester-1.13k.pdf), [русский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/ttester-1.13k.pdf), перевод Сергея Базыкина |
| Сравнение моделей тестеров, indman | [английский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/Clone-Comparison-Chart.pdf), [русский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/Clone-Comparison-Chart.pdf) |

В архиве есть также [старые версии и руководства для других плат](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation).

## Прошивки, схемы и программы

- [ComponentTester 1.57m](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware/ComponentTester-1.57m.tgz) — исходный код, на котором основан ComponentTester+, и [более старые версии](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware)
- [TransistorTester](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/k-firmware) Карла-Хайнца Кюббелера
- [Схемы, платы и адаптеры](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Hardware) для сборки или доработки тестера
- [Программы для Windows](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Software), которые работают с тестером

Если архив недоступен, копия тех же файлов есть [в одной из прежних версий этого репозитория](https://github.com/KapJI/component-tester/tree/0dfb51b2785f32f935a8ab21ff4e4e2817b5ef21).

## Лицензии

ComponentTester+ распространяется по [лицензии EUPL-1.2](https://github.com/KapJI/component-tester/blob/main/LICENSE), как и ComponentTester. Дополнительный шрифт для `UI_TERMINUS_VALUES` сделан на основе [Terminus Font](https://terminus-font.sourceforge.net/) и распространяется по [SIL Open Font License 1.1](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/OFL-1.1.txt). У остальных проектов и архивов свои условия.
