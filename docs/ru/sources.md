---
icon: lucide/library
---

# Источники и авторы

ComponentTester+ — изменённая версия **ComponentTester 1.57m** Маркуса Решке. На этой странице собраны исходные проекты и руководства к ним. В них описано много других тестеров и настроек, поэтому для LCR-T4 пользуйтесь этим руководством.

## Авторы

- **Маркус Фрейек** (Markus Frejek) разработал исходный транзистор-тестер на AVR и представил его в 2009 году на [mikrocontroller.net](https://www.mikrocontroller.net/topic/131804).
- **Карл-Хайнц Кюббелер** (Karl-Heinz Kübbeler) продолжил разработку в проекте [TransistorTester](https://github.com/kubi48/TransistorTester-source). Другое название — k-firmware. Проект описан [на отдельной странице](https://www.mikrocontroller.net/articles/AVR_Transistortester).
- **Маркус Решке** (Markus Reschke) написал ComponentTester, который называют также m-firmware. Он ведёт архив [Transistortester Warehouse](https://github.com/madires/Transistortester-Warehouse). Репозиторий ComponentTester+ начинался как форк этого архива.

В ComponentTester+ добавлены экраны для LCR-T4, симулятор и это руководство. Все изменения перечислены [в истории проекта](https://github.com/KapJI/component-tester/commits/main).

## Руководства

| Руководство | Языки |
| --- | --- |
| ComponentTester 1.57m, Маркус Решке | [английский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf), [немецкий](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/German/ctester-1.57m.pdf), [чешский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Czech/ctester-1.57m.pdf) |
| ComponentTester 1.50m, Маркус Решке | [русский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/ctester-1.50m.pdf), перевод indman |
| TransistorTester 1.13k, Карл-Хайнц Кюббелер | [английский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ttester-1.13k.pdf), [немецкий](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/German/ttester-1.13k.pdf), [русский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/ttester-1.13k.pdf), перевод Сергея Базыкина |
| Сравнение моделей тестеров, indman | [английский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/Clone-Comparison-Chart.pdf), [русский](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/Russian/Clone-Comparison-Chart.pdf) |

В архиве есть также [руководства к старым версиям и к другим платам](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation).

## Прошивки, схемы и программы

- [ComponentTester 1.57m](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware/ComponentTester-1.57m.tgz) — исходный код, на основе которого создан ComponentTester+, и [более старые версии](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/m-firmware)
- [TransistorTester](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Firmware/k-firmware) Карла-Хайнца Кюббелера
- [Схемы, платы и адаптеры](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Hardware) для сборки и доработки тестера
- [Программы для Windows](https://github.com/madires/Transistortester-Warehouse/tree/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Software) для работы с тестером

Если архив недоступен, те же файлы есть [в старой версии репозитория ComponentTester+](https://github.com/KapJI/component-tester/tree/0dfb51b2785f32f935a8ab21ff4e4e2817b5ef21).

## Лицензии

ComponentTester+ распространяется по [лицензии EUPL-1.2](https://github.com/KapJI/component-tester/blob/main/LICENSE), как и ComponentTester. Шрифт крупных цифр сделан на основе [Terminus Font](https://terminus-font.sourceforge.net/) и распространяется по [SIL Open Font License 1.1](https://github.com/KapJI/component-tester/blob/main/Firmware/T4-Classic/OFL-1.1.txt). У других проектов и архивов свои условия.
