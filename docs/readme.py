# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Write README.html, the first page of a firmware ZIP, from readme.html.

It links every language in PACKAGE/guide. LANGUAGE is the one on the tester, and
the guide can have others.

    python readme.py PACKAGE VERSION BOARD LANGUAGE
"""

import sys
from html import escape
from pathlib import Path
from string import Template

# the language and the names of the two links in it
GUIDES = {
    "en": ("English", "Installation", "User guide"),
    "ru": ("Русский", "Установка", "Руководство"),
    "de": ("Deutsch", "Installation", "Anleitung"),
    "cs": ("Čeština", "Instalace", "Návod"),
}


def write(package: Path, version: str, board: str, language: str) -> None:
    docs = Path(__file__).parent
    codes = sorted(
        (path.name for path in (package / "guide").iterdir()),
        key=list(GUIDES).index,
    )
    if not codes:
        sys.exit(f"Error: no guide in {package}")
    guides = []
    for code in codes:
        name, install, index = GUIDES[code]
        guides.append(
            f'<p class="guide" lang="{code}"><span>{name}</span>\n'
            f'<a href="guide/{code}/install.html">{install}</a>\n'
            f'<a href="guide/{code}/index.html">{index}</a></p>'
        )
    chip = (docs / "en/images/chip.svg").read_text(encoding="utf-8")
    chip = chip[chip.index("<svg") :].replace("<svg", '<svg aria-hidden="true"', 1)
    page = Template((docs / "readme.html").read_text(encoding="utf-8")).substitute(
        version=escape(version),
        board=escape(board),
        language=escape(language),
        guides="\n".join(guides),
        chip=chip.strip(),
    )
    (package / "README.html").write_text(page, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    folder, *texts = sys.argv[1:]
    write(Path(folder), *texts)
