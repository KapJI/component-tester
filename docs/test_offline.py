# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Test the pages and checks for the firmware ZIPs.

    python -m unittest test_offline.py
"""

import tempfile
import unittest
from pathlib import Path

from check_offline import check
from readme import GUIDES, write

REMOTE = "https://example.com/a"


class OfflineTest(unittest.TestCase):
    def setUp(self) -> None:
        temporary = tempfile.TemporaryDirectory(prefix="offline + ")
        self.addCleanup(temporary.cleanup)
        self.folder = Path(temporary.name)
        self.file("board/index.html", '<h1 id="top">Board</h1><a name="old"></a>')
        self.file("a b.png", "")
        self.file("chip.svg", '<svg id="dark"><path d="M0 0"/></svg>')

    def file(self, name: str, text: str) -> None:
        path = self.folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def test_good_pages(self) -> None:
        for html in [
            '<a href="board/index.html">x</a>',
            '<a href="board/index.html#top">x</a><a href="./board/index.html#old">x</a>',
            '<a href="#h">x</a><h2 id="h">x</h2><a href="#">x</a>',
            f'<a href="{REMOTE}">x</a><a href="mailto:a@example.com">x</a>',
            '<img src="a%20b.png"><img src="chip.svg#dark">',
            '<img src="data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\'>">',
            f'<!-- <img src="{REMOTE}"> --><code>&lt;img src="{REMOTE}"&gt;</code>',
        ]:
            with self.subTest(html):
                self.file("page.html", html)
                self.assertEqual(check(self.folder), [])

    def test_bad_pages(self) -> None:
        for html, reason in [
            ('<a href="board/">x</a>', "opens a folder"),
            ('<a href="./board">x</a>', "opens a folder"),
            ('<a href=".">x</a>', "opens a folder"),
            ('<a href="board/install.html">x</a>', "is missing"),
            ('<img src="b.png">', "is missing"),
            ('<a href="board/index.html#bottom">x</a>', "has a missing anchor"),
            ('<a href="#bottom">x</a>', "has a missing anchor"),
            ('<img src="chip.svg#light">', "has a missing anchor"),
            ('<a href="../page.html">x</a>', "leaves the folder"),
            ('<a href="/en/">x</a>', "needs a web server"),
            ('<a href="//example.com">x</a>', "has no https:"),
            ('<a href="file:///a.html">x</a>', "can't be opened"),
        ] + [
            (html, "loads something from another site")
            for html in [
                f'<img src="{REMOTE}">',
                f"<img src='{REMOTE}'>",
                f"<IMG SRC={REMOTE}>",
                '<img alt="a>b" src="//example.com/a">',
                f'<img srcset="a%20b.png 1x, {REMOTE} 2x">',
                f'<script src="{REMOTE}"></script>',
                f'<link rel="stylesheet" href="{REMOTE}">',
                f'<svg><use xlink:href="{REMOTE}"/></svg>',
                f"<p style=\"background: url('{REMOTE}')\">x</p>",
                f'<style>@import "{REMOTE}";</style>',
                f"<style>p {{ background: url({REMOTE}) }}</style>",
            ]
        ]:
            with self.subTest(html):
                self.file("page.html", html)
                errors = check(self.folder)
                self.assertEqual(len(errors), 1, errors)
                self.assertTrue(errors[0].endswith(reason), errors)

    def test_stylesheet(self) -> None:
        self.file("a.css", 'p { background: url("chip.svg#dark"), url(data:a) }')
        self.assertEqual(check(self.folder), [])
        for address in ("b.png", REMOTE):
            self.file("a.css", f"p {{ background: url({address}) }}")
            self.assertEqual(len(check(self.folder)), 1)

    def test_readme(self) -> None:
        self.file("NOTICE.txt", "")
        for code in reversed(GUIDES):
            self.file(f"guide/{code}/index.html", "")
            self.file(f"guide/{code}/install.html", "")
            write(self.folder, "v1 & 2", "LCR-T4", "Russian")
            self.assertEqual(check(self.folder), [])
        text = (self.folder / "README.html").read_text(encoding="utf-8")
        self.assertIn("<td>v1 &amp; 2</td>", text)
        self.assertIn("<td>Russian</td>", text)
        places = [text.index(f"guide/{code}/install.html") for code in GUIDES]
        self.assertEqual(places, sorted(places))
        self.assertLess(text.index("Make a backup first"), places[0])
        for word in ("<script", "http-equiv"):
            self.assertNotIn(word, text)


if __name__ == "__main__":
    unittest.main()
