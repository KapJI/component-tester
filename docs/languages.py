# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Let the language links of each page open the same page in the other language.

Zensical links the first page of each language. The theme's script corrects that
after a click, but not in a new tab, for search engines or without a web server.

    python languages.py site|offline
"""

import re
import sys
from pathlib import Path

LINK = re.compile(r'<(link|a) (rel="alternate" )?href="[^"]*" hreflang="(\w+)"')
CANONICAL = re.compile(r'<link rel="canonical" href="([^"]*)"')


def link_languages(folder: Path) -> None:
    codes = {path.name for path in folder.iterdir() if path.is_dir()}
    for page in sorted(folder.glob("*/**/*.html")):
        if page.name == "404.html":
            continue
        # the page in its language: board.html, or board/ for board/index.html
        code, *names = page.relative_to(folder).parts
        text = page.read_text(encoding="utf-8")
        canonical = CANONICAL.search(text)
        if canonical:
            names[-1] = ""
        up = "../" * len(names)
        path = "/".join(names)

        def link(match):
            tag, rel, other = match.groups()
            if other not in codes:
                sys.exit(f"{page} links the unknown language {other}")
            address = f"{up}{other}/{path}"
            # search engines need the whole address
            if canonical and tag == "link":
                start, end = canonical[1].split(f"/{code}/")
                address = f"{start}/{other}/{end}"
            return f'<{tag} {rel or ""}href="{address}" hreflang="{other}"'

        text, count = LINK.subn(link, text)
        if count != 2 * len(codes):
            sys.exit(f"{page} has {count} language links")
        page.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    link_languages(Path(sys.argv[1]))
