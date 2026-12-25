#!/bin/sh
# Pure-GS zero-libc verification script for ALL 8 greenchat-io-wave3 cores.
# Exercises each compiled ELF64 under `env -i PATH=""` (zero Python/Node/C).
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"

pack_i64_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 18446744073709551616
    for (i = 0; i < 8; i++) {
      b = v % 256
      printf "%c", b
      v = (v - b) / 256
    }
  }'
}

pack_i32_le() {
  awk -v v="$1" 'BEGIN {
    if (v < 0) v = v + 4294967296
    for (i = 0; i < 4; i++) {
      b = v % 256
      printf "%c", b
      v = (v - b) / 256
    }
  }'
}

run_gs_core_n() {
  _n="$1"
  _bin="$2"
  _mode="$3"
  shift 3
  {
    pack_i64_le 8
    pack_i64_le 8
    pack_i64_le "$_mode"
    _i=0
    while [ "$_i" -lt 8 ]; do
      pack_i32_le 0
      _i=$((_i + 1))
    done
    _c=0
    for _x in "$@"; do
      pack_i32_le "$_x"
      _c=$((_c + 1))
    done
    while [ "$_c" -lt 8 ]; do
      pack_i32_le 0
      _c=$((_c + 1))
    done
  } | env -i PATH="" "$_bin" | od -An -N"$((_n * 4))" -t d4 | awk '{$1=$1; print}'
}

PASS=0
FAIL=0
chk() {
  _label="$1"
  _got="$2"
  _exp="$3"
  if [ "$_got" = "$_exp" ]; then
    PASS=$((PASS + 1))
    echo "OK $_label -> [$_got]"
  else
    FAIL=$((FAIL + 1))
    echo "FAIL $_label got=[$_got] exp=[$_exp]" >&2
  fi
}

# R8 cores (4)
chk "ack.selftest"      "$(run_gs_core_n 3 "$DIR/gc_io3_receipt_ack_advance_core.elf" 0)"              "0 0 1"
chk "ack.adv"           "$(run_gs_core_n 3 "$DIR/gc_io3_receipt_ack_advance_core.elf" 1 10 25 100)"     "0 0 25"
chk "ack.noop"          "$(run_gs_core_n 3 "$DIR/gc_io3_receipt_ack_advance_core.elf" 1 10 10 100)"     "0 1 10"
chk "ack.oor"           "$(run_gs_core_n 3 "$DIR/gc_io3_receipt_ack_advance_core.elf" 1 10 105 100)"    "1 2 0"
chk "ack.bad"           "$(run_gs_core_n 3 "$DIR/gc_io3_receipt_ack_advance_core.elf" 1 -1 5 10)"       "2 3 0"
chk "ack.badmode"       "$(run_gs_core_n 3 "$DIR/gc_io3_receipt_ack_advance_core.elf" 9)"               "2 3 0"

chk "unread.selftest"   "$(run_gs_core_n 3 "$DIR/gc_io3_channel_unread_delta_core.elf" 0)"             "0 0 1"
chk "unread.inc"        "$(run_gs_core_n 3 "$DIR/gc_io3_channel_unread_delta_core.elf" 1 4 10 11 0 0)" "0 5 1"
chk "unread.muted"      "$(run_gs_core_n 3 "$DIR/gc_io3_channel_unread_delta_core.elf" 1 4 10 11 0 1)" "0 5 0"
chk "unread.self"       "$(run_gs_core_n 3 "$DIR/gc_io3_channel_unread_delta_core.elf" 1 4 10 11 1 0)" "0 4 0"
chk "unread.oldseq"     "$(run_gs_core_n 3 "$DIR/gc_io3_channel_unread_delta_core.elf" 1 4 10 10 0 0)" "0 4 0"
chk "unread.sat"        "$(run_gs_core_n 3 "$DIR/gc_io3_channel_unread_delta_core.elf" 1 2147483647 1 2 0 0)" "0 2147483647 1"
chk "unread.bad"        "$(run_gs_core_n 3 "$DIR/gc_io3_channel_unread_delta_core.elf" 1 -1 1 2 0 0)"  "2 0 0"

chk "rl.selftest"       "$(run_gs_core_n 3 "$DIR/gc_io3_rate_limit_bucket_core.elf" 0)"                 "0 0 1"
chk "rl.allow"          "$(run_gs_core_n 3 "$DIR/gc_io3_rate_limit_bucket_core.elf" 1 5 10 2 3 4)"      "0 0 6"
chk "rl.cap"            "$(run_gs_core_n 3 "$DIR/gc_io3_rate_limit_bucket_core.elf" 1 9 10 5 100 2)"    "0 0 8"
chk "rl.throttle"       "$(run_gs_core_n 3 "$DIR/gc_io3_rate_limit_bucket_core.elf" 1 1 10 2 0 6)"      "1 1 3"
chk "rl.zero_refill"    "$(run_gs_core_n 3 "$DIR/gc_io3_rate_limit_bucket_core.elf" 1 0 10 0 5 1)"      "1 1 999999"
chk "rl.badcap"         "$(run_gs_core_n 3 "$DIR/gc_io3_rate_limit_bucket_core.elf" 1 0 0 1 1 1)"       "2 3 0"

chk "perm.selftest"     "$(run_gs_core_n 3 "$DIR/gc_io3_member_role_perm_core.elf" 0)"                  "0 0 1"
chk "perm.allow"        "$(run_gs_core_n 3 "$DIR/gc_io3_member_role_perm_core.elf" 1 3 2 0 0 1)"        "0 0 0"
chk "perm.banned"       "$(run_gs_core_n 3 "$DIR/gc_io3_member_role_perm_core.elf" 1 5 1 1 0 0)"        "1 1 0"
chk "perm.muted"        "$(run_gs_core_n 3 "$DIR/gc_io3_member_role_perm_core.elf" 1 3 1 0 1 1)"        "1 2 0"
chk "perm.role"         "$(run_gs_core_n 3 "$DIR/gc_io3_member_role_perm_core.elf" 1 1 3 0 0 0)"        "1 3 0"
chk "perm.bad"          "$(run_gs_core_n 3 "$DIR/gc_io3_member_role_perm_core.elf" 1 -1 1 0 0 0)"       "2 4 0"

# R9 cores (4)
chk "auth.selftest"     "$(run_gs_core_n 3 "$DIR/gc_io3_auth_expiry_core.elf" 0)"                       "0 0 1"
chk "auth.valid"        "$(run_gs_core_n 3 "$DIR/gc_io3_auth_expiry_core.elf" 1 1000 2000 900 30 0)"    "0 0 0"
chk "auth.revoked"      "$(run_gs_core_n 3 "$DIR/gc_io3_auth_expiry_core.elf" 1 1000 2000 900 30 1)"    "1 1 0"
chk "auth.invalid_win"  "$(run_gs_core_n 3 "$DIR/gc_io3_auth_expiry_core.elf" 1 1000 800 900 30 0)"     "1 2 0"
chk "auth.not_yet"      "$(run_gs_core_n 3 "$DIR/gc_io3_auth_expiry_core.elf" 1 800 2000 900 30 0)"     "1 3 0"
chk "auth.expired"      "$(run_gs_core_n 3 "$DIR/gc_io3_auth_expiry_core.elf" 1 2030 2000 900 30 0)"    "1 4 0"
chk "auth.bad"          "$(run_gs_core_n 3 "$DIR/gc_io3_auth_expiry_core.elf" 1 -1 2000 900 30 0)"      "2 5 0"

chk "magic.selftest"    "$(run_gs_core_n 3 "$DIR/gc_io3_media_header_magic_core.elf" 0)"                "0 0 1"
chk "magic.png"         "$(run_gs_core_n 3 "$DIR/gc_io3_media_header_magic_core.elf" 1 137 80 78 71 13 10 26 10)" "0 1 0"
chk "magic.jpeg"        "$(run_gs_core_n 3 "$DIR/gc_io3_media_header_magic_core.elf" 1 255 216 255 224 0 0 0 0)"  "0 2 0"
chk "magic.pdf"         "$(run_gs_core_n 3 "$DIR/gc_io3_media_header_magic_core.elf" 1 37 80 68 70 45 49 0 0)"     "0 3 0"
chk "magic.zip"         "$(run_gs_core_n 3 "$DIR/gc_io3_media_header_magic_core.elf" 1 80 75 3 4 0 0 0 0)"        "0 4 0"
chk "magic.riff"        "$(run_gs_core_n 3 "$DIR/gc_io3_media_header_magic_core.elf" 1 82 73 70 70 0 0 0 0)"      "0 5 0"
chk "magic.mz_unknown"  "$(run_gs_core_n 3 "$DIR/gc_io3_media_header_magic_core.elf" 1 77 90 144 0 0 0 0 0)"      "1 0 0"

chk "upload.selftest"   "$(run_gs_core_n 4 "$DIR/gc_io3_upload_resume_offset_core.elf" 0)"              "0 0 1 0"
chk "upload.next"       "$(run_gs_core_n 4 "$DIR/gc_io3_upload_resume_offset_core.elf" 1 1000 300 2)"   "0 0 600 300"
chk "upload.tail"       "$(run_gs_core_n 4 "$DIR/gc_io3_upload_resume_offset_core.elf" 1 1000 300 3)"   "0 0 900 100"
chk "upload.complete"   "$(run_gs_core_n 4 "$DIR/gc_io3_upload_resume_offset_core.elf" 1 1000 300 4)"   "0 1 1000 0"
chk "upload.badcsz"     "$(run_gs_core_n 4 "$DIR/gc_io3_upload_resume_offset_core.elf" 1 1000 0 1)"     "2 2 0 0"
chk "upload.overflow"   "$(run_gs_core_n 4 "$DIR/gc_io3_upload_resume_offset_core.elf" 1 1000 1000000 5000)" "3 3 0 0"

chk "sync.selftest"     "$(run_gs_core_n 4 "$DIR/gc_io3_sync_cursor_merge_core.elf" 0)"                 "0 0 1 0"
chk "sync.pull_cap"     "$(run_gs_core_n 4 "$DIR/gc_io3_sync_cursor_merge_core.elf" 1 10 50 15)"        "0 0 15 25"
chk "sync.pull_exact"   "$(run_gs_core_n 4 "$DIR/gc_io3_sync_cursor_merge_core.elf" 1 40 50 15)"        "0 0 10 50"
chk "sync.up_to_date"   "$(run_gs_core_n 4 "$DIR/gc_io3_sync_cursor_merge_core.elf" 1 50 50 15)"        "0 1 50 0"
chk "sync.resync"       "$(run_gs_core_n 4 "$DIR/gc_io3_sync_cursor_merge_core.elf" 1 60 50 15)"        "0 2 50 0"
chk "sync.badbatch"     "$(run_gs_core_n 4 "$DIR/gc_io3_sync_cursor_merge_core.elf" 1 10 50 0)"         "2 3 0 0"

echo "GS_CORES_VERIFY PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
