<!--
SPDX-License-Identifier: EUPL-1.2
Copyright (c) 2026 Ruslan Sayfutdinov
-->

# Guide sources

The guide for owners of an LCR-T4, in [English](https://component-tester.pages.dev/en/) and [Russian](https://component-tester.pages.dev/ru/). You can also read it here on GitHub: [English](en/index.md), [Russian](ru/index.md).

[Zensical](https://zensical.org/) builds the site from these pages. With [uv](https://docs.astral.sh/uv/) installed, build it from the repository root:

```sh
docs/build.sh
python3 -m http.server --directory docs/site
```

Then open <http://localhost:8000/en/> or <http://localhost:8000/ru/>. The build fails on broken links between the pages, missing anchors in them and missing pictures. It doesn't check links to other sites. That includes those to GitHub, such as the sections of the firmware README, so check them yourself when a heading there changes. The versions are pinned in [uv.lock](uv.lock).

## Languages

Each language has its own folder and `zensical.LANGUAGE.toml`. [_redirects](_redirects) sends `/` to English. The language of the guide is independent of the one on the tester. The selector at the top of the pages ([language-selector.html](theme/partials/language-selector.html), instead of the one of the theme) shows the current language and opens the same page in another one. Its entries are in each `zensical.LANGUAGE.toml`, and [languages.py](languages.py) links the same page in them. It also stops the script of the theme from looking for the languages, because that would ask for sitemaps that don't exist. If the build says that the script has changed after an update of Zensical, check how it finds the languages now. Test it in `docs` with `uv run --locked python -m unittest test_languages.py`.

All languages have the same pages, and the build fails if one is missing. After changing a page, change it in the other languages too. If you can't translate it, say so in the pull request.

The Russian pages show the screens of the Russian firmware, with a table of the English texts in [index.md](ru/index.md). The English pages have no Russian texts. The front page of the repository is in [English](../README.md) and [Russian](../README.ru.md). Both have the same sections, so change them together and keep them short: details belong in the guide. Links to sections use the Russian headings, in the form that GitHub uses too. `guide.css` and `chip.svg` are links to the English ones. Pictures have to be copied, because GitHub doesn't show pictures that are symbolic links.

### Words in the Russian pages

Write a Russian page from the facts, and don't translate the English page sentence by sentence. The text should be natural but professional, like a good instrument manual: short, direct sentences without officialese or colloquial words. For example, write «извлеките», not «выньте», and «вывести из строя», not «сжечь». Use the same word for the same thing everywhere:

| Write | For | Don't write |
| --- | --- | --- |
| калибровка | adjustment, calibration | корректировка, except for the menu item with this name |
| панелька | socket | разъём, сокет |
| контакты 1, 2, 3 | holes or pins 1, 2, 3 of the tester | гнёзда, отверстия |
| щупы с зажимами | test leads with clips, at the first mention on a page and wherever the clips matter | провода с зажимами |
| щупы | test leads, after that | провода |
| вывод | lead of a part | ножка, контакт |
| ТЕСТ | the button | TEST, except in a quote of the English screen |
| короткое нажатие, in a sentence «нажмите», or «коротко нажмите» where the reader has to be told that the press is brief | brief press | быстрое нажатие |
| двойное нажатие, in a sentence «дважды нажмите» | two quick presses | два быстрых нажатия |
| удержание, in a sentence «удерживайте» | holding the button | длинное or долгое нажатие, держите |
| микроконтроллер | microcontroller of a tester: the ATmega328P and the unsupported ones | микросхема, except for integrated circuits in general |
| батарея | battery of the tester | батарейка, аккумулятор, except for a rechargeable one |
| номинал | value marked on a part | номинальное значение |
| показания | readings | результаты измерений |

A lead is connected «к контакту 1» and then is «на контакте 1», not «в контакт 1» or «в контакте 1». Copy the names of menu items and messages from the Russian screen, letter for letter.

## Menu icons

Use the same `icon` in each translation. For a component, use a symbol from [the circuit icons](theme/.icons/circuit), for example `icon: circuit/capacitor` in [capacitors.md](en/capacitors.md). The other symbols are `circuit/resistor-coil`, `circuit/diode` and `circuit/transistor`. They use the menu text colour in both themes.

## Pages in the ZIPs

`docs/build.sh --offline VERSION` builds the same pages into `docs/offline` for reading without a web server or internet. They have no search, because browsers don't let local pages load its index. [check.sh](../Firmware/T4-Classic/README.md#files-for-a-release) puts the pages of the commit into the folder `guide` of both ZIPs.

Owners extract the ZIP and open `README.html`. [readme.py](readme.py) writes it from [readme.html](readme.html), with the version, board and language of the firmware. It links all languages of the guide, whatever the language on the tester is.

[check_offline.py](check_offline.py) checks the extracted ZIPs: nothing is loaded from other sites, and links within them lead to existing files and anchors, not to folders. Test it in `docs` with `uv run --locked python -m unittest test_offline.py`.

The artifact `guide-site` of the [Guide workflow](../.github/workflows/docs.yml) is only for the site. Its links need a web server.

## Publishing

Every change of the guide on `main` goes to <https://component-tester.pages.dev/> with the [Guide workflow](../.github/workflows/docs.yml). To publish again without a change, start it by hand on `main`. It needs a GitHub environment `docs`, limited to the branch `main`, with two secrets:

- `CLOUDFLARE_API_TOKEN`: a token with only the permission **Account > Cloudflare Pages > Edit**
- `CLOUDFLARE_ACCOUNT_ID`: the ID of the account with the Pages project `component-tester`

Each pull request that changes the guide gets a preview at `https://pr-NUMBER.component-tester.pages.dev/en/`, with a link in a comment. A [workflow of its own](../.github/workflows/docs-preview.yml) uploads it with the same environment. GitHub always uses the version of this workflow on `main`, so a change to it only works after the merge.

If the pull request changes the text of a page or adds one, the header of the preview lists these pages in all languages and has a switch. Added text is green and removed text is red, but new pages have no marks. Turn the switch off to see the pages as they will be published. A preview without the list changes only other things, such as a style, a picture with the same file name or a removed page. It can also mean that the comparison failed, and then the run of the Guide workflow shows a warning. The marks come from [docs-preview](https://github.com/KapJI/docs-preview).

## Pictures

The screens come from the [simulator](../Firmware/T4-Classic/README.md#simulate-the-lcd). When a screen changes, prepare the simulator as described there and run these commands in `Firmware/T4-Classic`:

```sh
for f in r pot l cap ecap diode schottky dual npn nmos jfet triac none discharge; do node sim.cjs "$f"; done
node sim.cjs r menu
node sim.cjs r erased
node sim.cjs r adjust
node sim.cjs r profiles
for tool in pwm ir opto selftest; do node sim.cjs r "$tool"; done
node sim.cjs cap monitor
python3 ../../docs/screens.py . ../../docs/en/images/lcd
```

For `docs/ru/images/lcd`, build the firmware with `UI_RUSSIAN` instead of `UI_ENGLISH` and run the same commands with that folder at the end.

The pictures show the pixels on the glass of an LCD, with a faint grid and some space around them. [screens.py](screens.py) draws this and always gives the same files, so don't edit them. The startup picture shows the release `v0.1.0`. Other builds show their commit there, so restore `startup.png` unless that screen has changed. Also check the text and the descriptions of the pictures in the pages.

Keep only these screens in `images/lcd`, because [guide.css](en/guide.css) sets the size of all pictures there and dims them in dark mode. Other pictures belong in `images`.
