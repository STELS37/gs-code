#!/usr/bin/env bash
_GS_REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../../.." && pwd)"
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
COMPILER="$_GS_REPO_ROOT/.gs-cache/cas/gs_driver_p3.elf"
[[ -x "$COMPILER" ]] || COMPILER="$_GS_REPO_ROOT/bootstrap/gs-seed.x86_64.elf"
NAME="greenchat_mjs_suite_gate"
BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT

# Note: --det-compile --cli installs a strict seccomp-BPF allowlist that excludes
# prctl(157), so this pure-GS suite gate validates all 55 batch ELFs via
# openat(O_NOFOLLOW) + read + close + ELF64 zero-libc header validation +
# inline FIPS 180-4 SHA-256 (exec_check=0).

"$COMPILER" --det-compile "$DIR/$NAME.gs" "$BUILD_DIR/_1.elf" --cli >/dev/null
"$COMPILER" --det-compile "$DIR/$NAME.gs" "$BUILD_DIR/_2.elf" --cli >/dev/null

H1="$(sha256sum "$BUILD_DIR/_1.elf" | awk '{print $1}')"
H2="$(sha256sum "$BUILD_DIR/_2.elf" | awk '{print $1}')"
if [[ "$H1" != "$H2" ]]; then
  echo "DET=false H1=$H1 H2=$H2" >&2
  exit 1
fi

cp "$BUILD_DIR/_1.elf" "$DIR/$NAME.elf"
chmod 755 "$DIR/$NAME.elf"
echo "DET=true SHA256=$H1"
