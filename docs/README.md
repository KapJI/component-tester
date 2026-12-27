<!--
SPDX-License-Identifier: EUPL-1.2
Copyright (c) 2026 Ruslan Sayfutdinov
-->

# Guide sources

The guide for owners of an LCR-T4. [Read it here](en/index.md), the pages also work on GitHub.

[Zensical](https://zensical.org/) turns them into a site. With [uv](https://docs.astral.sh/uv/) installed, build it from the repository root:

```sh
docs/build.sh
python3 -m http.server --directory docs/site
```

Then open <http://localhost:8000/en/>. The build fails on broken links, anchors and image paths. The versions are pinned in [uv.lock](uv.lock).

Each language has its own folder and `zensical.LANGUAGE.toml`. So far there's only English.

## Pictures

The screens come from the [simulator](../Firmware/T4-Classic/README.md#simulate-the-lcd). When a screen changes, prepare the simulator as described there and run these commands in `Firmware/T4-Classic`:

```sh
for f in r ecap diode npn nmos none discharge; do node sim.cjs "$f"; done
node sim.cjs r menu
node sim.cjs r erased
node sim.cjs cap monitor
python3 ../../docs/screens.py . ../../docs/en/images
```

Also check the text and the descriptions of the pictures in the pages.
