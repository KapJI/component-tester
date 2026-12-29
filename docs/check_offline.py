# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Check that the pages in a folder work without a web server and internet.

They may not load anything from another site. Links within the folder have to
name an existing file, because a browser shows a list of files for a folder, and
an existing anchor in it. Links to other sites are fine but aren't followed.

    python check_offline.py FOLDER
"""

import re
import sys
from collections.abc import Callable
from functools import cache
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

ADDRESSES = {"src", "href", "xlink:href", "poster", "data", "background"}
SCHEME = re.compile(r"([a-z][a-z0-9+.-]*):", re.IGNORECASE)
CSS_ADDRESS = re.compile(
    r"""(?:url\(|@import)\s*(?:"([^"]*)"|'([^']*)'|([^\s"')]+))""", re.IGNORECASE
)


def css_addresses(text: str) -> list[str]:
    return ["".join(groups) for groups in CSS_ADDRESS.findall(text)]


class Page(HTMLParser):
    """Collect the anchors, links to click and addresses that a page loads."""

    def __init__(self, path: Path) -> None:
        super().__init__()
        self.anchors: set[str] = set()
        self.links: list[str] = []
        self.loads: list[str] = []
        self.in_style = False
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.in_style = tag == "style"
        for name, value in attrs:
            value = value or ""
            if name == "id" or (tag == "a" and name == "name"):
                self.anchors.add(value)
            elif name in ADDRESSES:
                (self.links if tag in ("a", "area") else self.loads).append(value)
            elif name in ("srcset", "imagesrcset"):
                self.loads += [part.split()[0] for part in value.split(",") if part.strip()]
            elif name == "style":
                self.loads += css_addresses(value)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        self.in_style = False

    def handle_data(self, data: str) -> None:
        if self.in_style:
            self.loads += css_addresses(data)

    def handle_endtag(self, tag: str) -> None:
        self.in_style = False


def problem(
    parse: Callable[[Path], Page],
    root: Path,
    source: Path,
    address: str,
    loaded: bool,
) -> str | None:
    """Say why an address in the file source doesn't work, or return None."""
    address = address.strip()
    scheme = SCHEME.match(address)
    if scheme:
        name = scheme[1].lower()
        if name == "data" or (not loaded and name in ("http", "https", "mailto")):
            return None
        return "loads something from another site" if loaded else "can't be opened"
    if address.startswith("//"):
        return "loads something from another site" if loaded else "has no https:"
    if address.startswith("/"):
        return "needs a web server"
    address, _, anchor = address.partition("#")
    address = unquote(address.partition("?")[0])
    target = (source.parent / address).resolve() if address else source
    if not target.is_relative_to(root):
        return "leaves the folder"
    if target.is_dir():
        return "opens a folder"
    if not target.is_file():
        return "is missing"
    if anchor and target.suffix in (".html", ".svg"):
        if unquote(anchor) not in parse(target).anchors:
            return "has a missing anchor"
    return None


def check(folder: Path) -> list[str]:
    """Return the problems of all pages and stylesheets in a folder."""
    parse = cache(Page)
    root = folder.resolve()
    pages = sorted(root.rglob("*.html"))
    if not pages:
        return [f"no pages in {folder}"]
    found = []
    for path in pages:
        page = parse(path)
        found += [(path, address, False) for address in page.links]
        found += [(path, address, True) for address in page.loads]
    for path in sorted(root.rglob("*.css")):
        text = path.read_text(encoding="utf-8")
        found += [(path, address, True) for address in css_addresses(text)]
    errors = []
    for path, address, loaded in found:
        reason = problem(parse, root, path, address, loaded)
        if reason:
            errors.append(f'{path.relative_to(root)}: "{address}" {reason}')
    return errors


if __name__ == "__main__":
    problems = check(Path(sys.argv[1]))
    if problems:
        sys.exit("\n".join(["Error: the pages don't work offline", *problems]))
