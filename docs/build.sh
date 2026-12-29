#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

# Build the guide in every language into docs/site. Broken links and anchors
# within the guide and missing pictures fail the build, but links to other sites
# aren't checked. Needs only uv, not the AVR toolchain.
# Cloudflare Pages uses _redirects, and 404.html for addresses outside a language.
#
#   ./build.sh [--offline VERSION]
#
# --offline builds the pages for the ZIPs of this version into docs/offline. They
# work without a web server and load nothing from the internet.
set -eu
version=
if [ $# = 2 ] && [ "$1" = --offline ]; then
  version=$2
elif [ $# != 0 ]; then
  echo "Usage: $0 [--offline VERSION]" >&2
  exit 1
fi
cd "$(dirname "$0")"

# usage: build CONFIG
build() {
  uv run --locked zensical build --clean --strict --config-file "$1"
}

for config in zensical.*.toml; do
  language=${config#zensical.}
  language=${language%.toml}
  if [ "$(cd en && echo *.md)" != "$(cd "$language" && echo *.md)" ]; then
    echo "Error: docs/$language and docs/en have different pages" >&2
    exit 1
  fi
done

if [ -z "$version" ]; then
  rm -rf site
  for config in zensical.*.toml; do
    build "$config"
  done
  cp _redirects site/
  cp site/en/404.html site/
  exit
fi

rm -rf offline
for config in zensical.*.toml; do
  language=${config#zensical.}
  language=${language%.toml}
  # Browsers don't let local pages load the search index. With the address of the
  # repository, the pages would ask GitHub for its stars.
  uv run --locked python - "$config" "offline.$language.toml" "$version" << 'EOF'
import re
import sys
from pathlib import Path

source, target, version = sys.argv[1:]
text = Path(source).read_text(encoding="utf-8")
for old, new in [
    (r'site_url = ".*"\n', "use_directory_urls = false\n"),
    (r'repo_url = ".*"\nrepo_name = ".*"\n', ""),
    (r'copyright = "', f'copyright = "ComponentTester+ {version}. '),
    (r'site_dir = "site/', 'site_dir = "offline/'),
]:
    text, count = re.subn(f"^{old}", new, text, flags=re.MULTILINE)
    if count != 1:
        sys.exit(f"{source} must contain {old} exactly once")
text += "\n[project.plugins.search]\nenabled = false\n"
Path(target).write_text(text, encoding="utf-8")
EOF
  build "offline.$language.toml"
  rm "offline.$language.toml" # only this script needs it
  (cd "offline/$language" && rm -f 404.html search.json sitemap.xml)
done
# The theme's script finds the same page in the other language, but only on a site.
uv run --locked python - << 'EOF'
import re
from pathlib import Path

for page in Path("offline").glob("*/*.html"):
    text = page.read_text(encoding="utf-8")
    text = re.sub(r'href="(\.\./\w+/)" hreflang=', rf'href="\1{page.name}" hreflang=', text)
    page.write_text(text, encoding="utf-8")
EOF
uv run --locked python check_offline.py offline
