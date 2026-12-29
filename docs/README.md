<!--
SPDX-License-Identifier: EUPL-1.2
Copyright (c) 2026 Ruslan Sayfutdinov
-->

# Guide sources

The guide for owners of an LCR-T4. Read it [on its site](https://component-tester.pages.dev/en/) or [here on GitHub](en/index.md).

[Zensical](https://zensical.org/) builds the site from these pages. With [uv](https://docs.astral.sh/uv/) installed, build it from the repository root:

```sh
docs/build.sh
python3 -m http.server --directory docs/site
```

Then open <http://localhost:8000/en/>. The build fails on broken links between the pages, missing anchors in them and missing pictures. It doesn't check links to other sites. That includes those to GitHub, such as the sections of the firmware README, so check them yourself when a heading there changes. The versions are pinned in [uv.lock](uv.lock).

Each language has its own folder and `zensical.LANGUAGE.toml`. So far there's only English, so [_redirects](_redirects) sends `/` there.

## Pages in the ZIPs

`docs/build.sh --offline VERSION` builds the same pages into `docs/offline` for reading without a web server or internet. They have no search, because browsers don't let local pages load its index. [check.sh](../Firmware/T4-Classic/README.md#files-for-a-release) puts the pages of the commit into the folder `guide` of both ZIPs.

Owners extract the ZIP and open `README.html`. [readme.py](readme.py) writes it from [readme.html](readme.html), with the version, board and language of the firmware. It links all languages of the guide, whatever the language on the tester is. For a new language of the guide, add its names there.

[check_offline.py](check_offline.py) checks the extracted ZIPs: nothing is loaded from other sites, and links within them lead to existing files and anchors, not to folders. Test it in `docs` with `uv run --locked python -m unittest test_offline.py`.

The artifact `guide-site` of the [Guide workflow](../.github/workflows/docs.yml) is only for the site. Its links need a web server.

## Publishing

Every change of the guide on `main` goes to <https://component-tester.pages.dev/> with the [Guide workflow](../.github/workflows/docs.yml). To publish again without a change, start it by hand on `main`. It needs a GitHub environment `docs`, limited to the branch `main`, with two secrets:

- `CLOUDFLARE_API_TOKEN`: a token with only the permission **Account > Cloudflare Pages > Edit**
- `CLOUDFLARE_ACCOUNT_ID`: the ID of the account with the Pages project `component-tester`

Each pull request that changes the guide gets a preview at `https://pr-NUMBER.component-tester.pages.dev/en/`, with a link in a comment. A [workflow of its own](../.github/workflows/docs-preview.yml) uploads it with the same environment. GitHub always uses the version of this workflow on `main`, so a change to it only works after the merge.

## Pictures

The screens come from the [simulator](../Firmware/T4-Classic/README.md#simulate-the-lcd). When a screen changes, prepare the simulator as described there and run these commands in `Firmware/T4-Classic`:

```sh
for f in r ecap diode npn nmos none discharge; do node sim.cjs "$f"; done
node sim.cjs r menu
node sim.cjs r erased
node sim.cjs r adjust
node sim.cjs cap monitor
python3 ../../docs/screens.py . ../../docs/en/images/lcd
```

The pictures show the pixels on the glass of an LCD, with a faint grid and some space around them. [screens.py](screens.py) draws this and always gives the same files, so don't edit them. Also check the text and the descriptions of the pictures in the pages.

Keep only these screens in `images/lcd`, because [guide.css](en/guide.css) sets the size of all pictures there and dims them in dark mode. Other pictures belong in `images`.
