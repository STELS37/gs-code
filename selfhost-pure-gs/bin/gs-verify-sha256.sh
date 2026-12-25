#!/bin/sh
# Reusable pure-GS syscall + SHA-256 verification helper for selfhost-pure-gs/
# Zero Python, zero Node, zero libc. Enforces O_NOFOLLOW=0400000 (via gs_sha256.elf),
# env -i PATH="", static ELF64 (INTERP=0 DYN_SEC=0 NEEDED=0), and policy kernel check.
# Usage:
#   selfhost-pure-gs/bin/gs-verify-sha256.sh <dir-with-SHA256SUMS>
#   selfhost-pure-gs/bin/gs-verify-sha256.sh --selftest
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
SHA256_ELF="$DIR/gs_sha256.elf"
POLICY_ELF="$DIR/gs_syscall_sha256_verify.elf"
PACK_ELF="$DIR/gs_pack_le.elf"
OD_ELF="$DIR/gs_od_read.elf"

if [ "${1:-}" = "--selftest" ]; then
  rc_ok=$("$PACK_ELF" u64 655360 1 3 4096 65536 64 1 0 | env -i PATH="" "$POLICY_ELF" | "$OD_ELF" i64)
  rc_no_nofollow=$("$PACK_ELF" u64 0 1 3 4096 65536 64 1 0 | env -i PATH="" "$POLICY_ELF" | "$OD_ELF" i64)
  rc_env=$("$PACK_ELF" u64 655360 0 3 4096 65536 64 1 0 | env -i PATH="" "$POLICY_ELF" | "$OD_ELF" i64)
  rc_eloop=$("$PACK_ELF" u64 655360 1 -40 0 65536 64 1 0 | env -i PATH="" "$POLICY_ELF" | "$OD_ELF" i64)
  rc_elf=$("$PACK_ELF" u64 655360 1 3 4096 65536 64 1 1 | env -i PATH="" "$POLICY_ELF" | "$OD_ELF" i64)
  rc_sha=$("$PACK_ELF" u64 655360 1 3 4096 65536 64 0 0 | env -i PATH="" "$POLICY_ELF" | "$OD_ELF" i64)
  rc_cap=$("$PACK_ELF" u64 655360 1 3 65537 65536 64 1 0 | env -i PATH="" "$POLICY_ELF" | "$OD_ELF" i64)
  if [ "$rc_ok" = "0" ] && [ "$rc_no_nofollow" = "1" ] && [ "$rc_env" = "1" ] && \
     [ "$rc_eloop" = "2" ] && [ "$rc_elf" = "3" ] && [ "$rc_sha" = "4" ] && [ "$rc_cap" = "5" ]; then
    echo "GS_VERIFY_SHA256_SELFTEST=PASS 7/7"
    exit 0
  fi
  echo "GS_VERIFY_SHA256_SELFTEST=FAIL ok=$rc_ok nf=$rc_no_nofollow env=$rc_env eloop=$rc_eloop elf=$rc_elf sha=$rc_sha cap=$rc_cap" >&2
  exit 1
fi

TARGET="${1:-.}"
[ -d "$TARGET" ] || { echo "GS_VERIFY_SHA256=FAIL missing_dir=$TARGET" >&2; exit 2; }
[ -f "$TARGET/SHA256SUMS" ] || { echo "GS_VERIFY_SHA256=FAIL missing_sha256sums=$TARGET/SHA256SUMS" >&2; exit 2; }

(cd "$TARGET" && env -i PATH="" "$SHA256_ELF" -c --quiet SHA256SUMS)
echo "GS_VERIFY_SHA256=PASS dir=$TARGET o_nofollow=0400000 env=empty"
