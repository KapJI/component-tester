#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

# Print the notice about modifications and licenses for published archives.
#
#   ./notice.sh [--version]
#
# --version prints only the version. It's a tag of the commit such as
# v0.1.0-rc.1 if it belongs to the version on the startup screen. Other commits
# get names such as v0.1.0-dev-1a2b3c4.
#
# The version comes from Git. An unpacked source archive has no Git data, so its
# own NOTICE.txt is printed again. Without that the commit is unknown.

set -eu
cd "$(dirname "$0")"

repository=https://github.com/KapJI/component-tester
folder=Firmware/T4-Classic

in_git=yes
git ls-files --error-unmatch notice.sh > /dev/null 2>&1 || in_git=no
if [ $in_git = no ] && [ -s NOTICE.txt ]; then
  if [ "${1:-}" = --version ]; then
    sed -n 's/^Version: *//p' NOTICE.txt
  else
    cat NOTICE.txt
  fi
  exit
fi

screen=$(sed -n 's/.*centered(.*"LCR-T4 *\(v[0-9.]*\)".*/\1/p' T4.inc)
[ -n "$screen" ] || {
  echo "Error: no version in T4.inc" >&2
  exit 1
}
if [ $in_git = yes ]; then
  commit=$(git rev-parse HEAD)
  date=$(git log -1 --format=%cd --date=short)
  version=$screen-dev-$(echo "$commit" | cut -c1-7)
  for tag in $(git tag --points-at HEAD); do
    case $tag in "$screen" | "$screen"-*) version=$tag ;; esac
  done
  modified=
  git diff --quiet HEAD -- . || {
    version=$version-modified
    modified=' with local changes'
  }
else
  commit=master date=unknown version=$screen-dev-unknown modified=' or older'
fi

if [ "${1:-}" = --version ]; then
  echo "$version"
  exit
fi

cat << EOF
ComponentTester+ for LCR-T4

Version:  $version
Commit:   $commit$modified
Date:     $date
Source:   $repository/tree/$commit/$folder

This is a modified version of ComponentTester 1.57m by Markus Reschke. It has
been changed since 25 December 2026, up to the date above. The date of each
change is in the history:
$repository/commits/$commit/$folder

The firmware is licensed under the European Union Public Licence 1.2, see
EUPL-v1.2.txt. The font of the large values is derived from Terminus Font and
has the SIL Open Font License 1.1, see OFL-1.1.txt.
EOF
