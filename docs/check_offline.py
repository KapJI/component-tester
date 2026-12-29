# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Fail if pages or stylesheets in a folder load something from another site.

Links that the reader has to click are fine.

    python check_offline.py FOLDER
"""

import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ADDRESSES = {"src", "href", "xlink:href", "poster", "data", "background"}
REMOTE = re.compile(r"\s*([a-z][a-z0-9+.-]*:)?//", re.IGNORECASE)
REMOTE_CSS = re.compile(
    r"""(url\(|@import)\s*["']?\s*([a-z][a-z0-9+.-]*:)?//""", re.IGNORECASE
)


class Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.found: list[str] = []
        self.in_style = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.in_style = tag == "style"
        for name, value in attrs:
            value = value or ""
            if name in ADDRESSES and tag not in ("a", "area"):
                remote = REMOTE.match(value)
            elif name in ("srcset", "imagesrcset"):
                remote = any(REMOTE.match(part) for part in value.split(","))
            else:
                remote = name == "style" and REMOTE_CSS.search(value)
            if remote:
                self.found.append(f'<{tag} {name}="{value}">')

    def handle_data(self, data: str) -> None:
        if self.in_style and REMOTE_CSS.search(data):
            self.found.append("<style>")

    def handle_endtag(self, tag: str) -> None:
        self.in_style = False


folder = Path(sys.argv[1])
pages = sorted(folder.rglob("*.html"))
if not pages:
    sys.exit(f"Error: no pages in {folder}")
errors = []
for path in pages:
    page = Page()
    page.feed(path.read_text(encoding="utf-8"))
    page.close()
    errors += [f"{path}: {found}" for found in page.found]
for path in sorted(folder.rglob("*.css")):
    if REMOTE_CSS.search(path.read_text(encoding="utf-8")):
        errors.append(f"{path}: url() or @import")
if errors:
    sys.exit("\n".join(["Error: these files load something from another site", *errors]))
