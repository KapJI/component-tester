#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

# Build the guide in every language into docs/site. Broken links, anchors and
# image paths fail the build. Needs only uv, not the AVR toolchain.
set -eu
cd "$(dirname "$0")"
rm -rf site
for config in zensical.*.toml; do
  uv run --locked zensical build --clean --strict --config-file "$config"
done
