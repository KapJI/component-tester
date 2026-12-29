# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

"""Test the links between the languages of the guide.

    python -m unittest test_languages.py
"""

import tempfile
import unittest
from pathlib import Path

from languages import NOTHING, SCRIPT, link_languages

SITE = "https://example.com"


def head(code: str) -> str:
    return f'<link rel="alternate" href="../../{code}/" hreflang="{code}">'


def selector(code: str) -> str:
    return f'<a href="../../{code}/" hreflang="{code}" class="x">{code}</a>'


GOOD = head("en") + head("ru") + selector("en") + selector("ru")


class LanguagesTest(unittest.TestCase):
    def setUp(self) -> None:
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.folder = Path(temporary.name)
        for code in ("en", "ru"):
            self.file(f"{code}/assets/javascripts/bundle.1.min.js", f'a("{SCRIPT}")')

    def file(self, name: str, text: str) -> Path:
        path = self.folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def test_site(self) -> None:
        page = self.file(
            "en/board/index.html",
            f'<link rel="canonical" href="{SITE}/en/board/">{GOOD}',
        )
        link_languages(self.folder)
        text = page.read_text(encoding="utf-8")
        for code in ("en", "ru"):
            self.assertIn(f'<a href="../../{code}/board/" hreflang="{code}"', text)
            self.assertIn(
                f'<link rel="alternate" href="{SITE}/{code}/board/" hreflang="{code}"',
                text,
            )

    def test_offline(self) -> None:
        page = self.file("ru/board.html", GOOD)
        link_languages(self.folder)
        text = page.read_text(encoding="utf-8")
        self.assertEqual(text.count('href="../en/board.html"'), 2)
        self.assertEqual(text.count('href="../ru/board.html"'), 2)

    def test_wrong_languages(self) -> None:
        for html in [
            "",
            # the right number of links, but one language twice
            GOOD.replace(selector("ru"), selector("en")),
            GOOD.replace(head("ru"), head("en")),
            # each language twice, but not once in each place
            head("en") * 2 + selector("ru") * 2,
            GOOD.replace(selector("ru"), head("ru")),
            GOOD + selector("ru"),
            GOOD + selector("de"),
        ]:
            with self.subTest(html):
                self.file("en/board.html", html)
                with self.assertRaises(SystemExit):
                    link_languages(self.folder)

    def test_script(self) -> None:
        link_languages(self.folder)
        for path in self.folder.glob("*/assets/javascripts/*.js"):
            self.assertEqual(path.read_text(encoding="utf-8"), f'a("{NOTHING}")')
        # another version of the theme needs another look
        with self.assertRaises(SystemExit):
            link_languages(self.folder)


if __name__ == "__main__":
    unittest.main()
