#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Copyright (c) 2026 Ruslan Sayfutdinov

# Print the notice about modifications and licenses for published archives.
#
#   sh ./notice.sh [--version | --splash]
#
# --version prefers the release tag to its latest prerelease. Other commits get
# names such as v0.1.0-dev-1a2b3c4. Changes in this folder add "-modified".
#
# --splash prints the second line of the startup screen.
# The version comes from Git. An unpacked source archive has no Git data, so its
# own NOTICE.txt is printed again. A source ZIP from GitHub has neither, but Git
# writes the commit into this script, see "snapshot" below. It can't tell if the
# commit is a release or if files have been changed since the download. Without
# any of these the commit is unknown.

set -eu
cd "$(dirname "$0")"

repository=https://github.com/KapJI/component-tester
folder=Firmware/T4-Classic
release=v0.1.0
# "git archive", which GitHub uses too, replaces this with the full hash of the
# commit. .gitattributes turns this on.
snapshot='$Format:%H$'
case $snapshot in
  *[!0-9a-f]*) snapshot= ;;
esac
[ ${#snapshot} = 40 ] || snapshot=

in_git=yes
{ git ls-files --error-unmatch notice.sh && git rev-parse --verify HEAD; } \
  > /dev/null 2>&1 || in_git=no
if [ $in_git = no ] && [ -s NOTICE.txt ]; then
  case ${1:-} in
    --version | --splash)
      version=$(sed -n 's/^Version: *//p' NOTICE.txt)
      commit=$(sed -n 's/^Commit: *\([^ ]*\).*/\1/p' NOTICE.txt) ;;
    *) cat NOTICE.txt; exit ;;
  esac
elif [ $in_git = yes ]; then
  commit=$(git rev-parse HEAD)
  date=$(git log -1 --format=%cd --date=short)
  version=$release-dev-$(echo "$commit" | cut -c1-7)
  # in ascending order, and the release is behind its prereleases
  for tag in $(git tag --points-at HEAD --sort=version:refname --list "$release-*") \
    $(git tag --points-at HEAD --list "$release"); do
    version=$tag
  done
  modified=
  # "make dist" also takes sources that Git ignores
  if [ -n "$(git status --porcelain --untracked-files=all -- .)" ] ||
    [ -n "$(git ls-files --others -- ':(glob)*.[chS]' ':(glob)bitmaps/*.h')" ]; then
    version=$version-modified
    modified=' with local changes'
  fi
elif [ -n "$snapshot" ]; then
  commit=$snapshot date=unknown modified=' (changes after the download are unknown)'
  version=$release-dev-$(echo "$commit" | cut -c1-7)
else
  commit=main date=unknown version=$release-dev-unknown modified=' or older'
fi

case ${1:-} in
  --version) echo "$version"; exit ;;
  --splash)
    case $version in
      *-modified) label="$(echo "$commit" | cut -c1-7)*" ;;
      *-dev-*) label=${version##*-dev-} ;;
      *) label=$version ;;
    esac
    # The label goes into a C string and has to fit on one LCD line. With 15 characters
    # both edges of the display stay free, also behind a wide letter such as "m".
    case $label in
      '' | *[!a-zA-Z0-9.*-]*) echo "Invalid startup label: $label" >&2; exit 1 ;;
    esac
    [ "${#label}" -le 15 ] || { echo "Startup label longer than 15 characters: $label" >&2; exit 1; }
    if [ "${#label}" -le 8 ]; then
      printf 'LCR-T4 %7s\n' "$label"
    else
      echo "$label"
    fi
    exit ;;
esac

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
