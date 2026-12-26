#!/bin/sh
# Pure-POSIX E2E, byte-exact 0-overhead, and fail-closed diagnostic test suite
# for zero-cost `record` / `view` / bitfield lowering in S1-S5 (gs_driver_p3.elf).
# Zero new C files, zero node/python/awk dependencies.

set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
BIN_DIR="$REPO_ROOT/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK_LE="$BIN_DIR/gs_pack_le.elf"
OD_READ="$BIN_DIR/gs_od_read.elf"

TMP="$(mktemp -d "${TMPDIR:-/tmp}/gs-rv-test-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT HUP INT TERM

PASS=0
FAIL=0

ok() {
  PASS=$((PASS + 1))
  printf 'PASS %s\n' "$1"
}

fail() {
  FAIL=$((FAIL + 1))
  printf 'FAIL %s: %s\n' "$1" "$2" >&2
}

OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "FAIL: missing oracle $OPS_ORACLE" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
check_zero_libc() {
  elf="$1"
  _i="$(readelf -lW "$elf" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$elf" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$elf" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    fail "$elf" "zero-libc oracle rejected (rc=${1:-?} ok=${2:-?})"
    return 1
  fi
  return 0
}

run_reg_scalar_s1() {
  elf="$1"
  nwords="$2"
  shift 2
  # Last arg is scalar p; preceding nwords args are i32 region elements
  _vals=""
  _c=0
  while [ "$_c" -lt "$nwords" ]; do
    _vals="$_vals $1"
    shift
    _c=$((_c + 1))
  done
  _sc="$1"
  _od_v=$( {
    "$PACK_LE" u64 "$nwords"
    "$PACK_LE" u64 "$_sc"
    for _w in $_vals; do
      "$PACK_LE" i32 "$_w"
    done
  } | "$ENV_EXEC" "$elf" | "$OD_READ" i64); _od_v=${_od_v%% *}; set -- $_od_v; printf '%s' "${1:-}"
}

run_reg_scalar() {
  elf="$1"
  nwords="$2"
  shift 2
  _od_v=$( {
    "$PACK_LE" u64 "$nwords"
    while [ "$#" -gt 0 ]; do
      "$PACK_LE" i32 "$1"
      shift
    done
  } | "$ENV_EXEC" "$elf" | "$OD_READ" i64); _od_v=${_od_v%% *}; set -- $_od_v; printf '%s' "${1:-}"
}

check_neg() {
  name="$1"
  expect_code="$2"
  src_file="$3"
  out_err="$(sh "$COMPILER" "$src_file" "$TMP/neg.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result 2>&1 || true)"
  case "$out_err" in *"$expect_code"*) _ok=1 ;; *) _ok=0 ;; esac
  if [ "$_ok" -eq 1 ]; then
    ok "neg:$name ($expect_code)"
  else
    fail "neg:$name" "expected $expect_code, got: $out_err"
  fi
}

# =========================================================================
# 1. Single-record word field READ: EXACT 0 B delta + byte-exact SHA-256
# =========================================================================
cat > "$TMP/t1_rv.gs" << 'EOF'
record Header {
  op: 0,
  flags: 1,
  seq: 2,
}
view hdr: Header = buf;
fn sum_hdr(buf: ints) -> int = hdr.op + hdr.flags + hdr.seq;
EOF

cat > "$TMP/t1_man.gs" << 'EOF'
fn sum_hdr(buf: ints) -> int = ints_get(buf, 0, 0) + ints_get(buf, 1, 0) + ints_get(buf, 2, 0);
EOF

sh "$COMPILER" "$TMP/t1_rv.gs" "$TMP/t1_rv_a.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result >/dev/null
sh "$COMPILER" "$TMP/t1_rv.gs" "$TMP/t1_rv_b.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result >/dev/null
sh "$COMPILER" "$TMP/t1_man.gs" "$TMP/t1_man.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result >/dev/null

check_zero_libc "$TMP/t1_rv_a.elf"
s1a="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t1_rv_a.elf")"
s1b="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t1_rv_b.elf")"
s1m="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t1_man.elf")"
sz1rv="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t1_rv_a.elf")"
sz1m="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t1_man.elf")"
[ "$s1a" = "$s1b" ] && ok "t1_det" || fail "t1_det" "$s1a != $s1b"
[ "$sz1rv" = "$sz1m" ] && ok "t1_size_delta_0 (B vs B)" || fail "t1_size" "B != B"
[ "$s1a" = "$s1m" ] && ok "t1_sha256_identical_to_manual" || fail "t1_sha" "rv=$s1a man=$s1m"

v1rv="$(run_reg_scalar "$TMP/t1_rv_a.elf" 3 10 20 30)"
v1m="$(run_reg_scalar "$TMP/t1_man.elf" 3 10 20 30)"
[ "$v1rv" = "60" ] && [ "$v1rv" = "$v1m" ] && ok "t1_runtime ($v1rv)" || fail "t1_runtime" "rv=$v1rv man=$v1m"

# =========================================================================
# 2. Single-record word field WRITE: EXACT 0 B delta + byte-exact SHA-256
# =========================================================================
cat > "$TMP/t2_rv.gs" << 'EOF'
record Header {
  op: 0,
  flags: 1,
  seq: 2,
}
view hdr: Header = buf;
fn bump_seq(buf: ints) -> ints = hdr.seq = hdr.seq + 7;
EOF

cat > "$TMP/t2_man.gs" << 'EOF'
fn bump_seq(buf: ints) -> ints = ints_set(buf, 2, ints_get(buf, 2, 0) + 7);
EOF

sh "$COMPILER" "$TMP/t2_rv.gs" "$TMP/t2_rv.elf" --ordinal 0 --regions 1 --scalars 0 --region-result >/dev/null
sh "$COMPILER" "$TMP/t2_man.gs" "$TMP/t2_man.elf" --ordinal 0 --regions 1 --scalars 0 --region-result >/dev/null
check_zero_libc "$TMP/t2_rv.elf"
s2rv="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t2_rv.elf")"
s2m="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t2_man.elf")"
sz2rv="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t2_rv.elf")"
sz2m="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t2_man.elf")"
[ "$sz2rv" = "$sz2m" ] && ok "t2_write_size_delta_0 (B vs B)" || fail "t2_size" "B != B"
[ "$s2rv" = "$s2m" ] && ok "t2_write_sha256_identical" || fail "t2_sha" "rv=$s2rv man=$s2m"

# =========================================================================
# 3. Array-of-records view `kv[i].val` + constant-folded `kv[3].val` + explicit stride
# =========================================================================
cat > "$TMP/t3_rv.gs" << 'EOF'
record KvEntry stride 2 {
  key: 0,
  val: 1,
}
view kv: KvEntry[] = tbl;
fn read_kv(tbl: ints, i: int) -> int = kv[i].key + kv[i].val + kv[3].val;
EOF

cat > "$TMP/t3_man.gs" << 'EOF'
fn read_kv(tbl: ints, i: int) -> int = ints_get(tbl, i*2, 0) + ints_get(tbl, i*2+1, 0) + ints_get(tbl, 7, 0);
EOF

sh "$COMPILER" "$TMP/t3_rv.gs" "$TMP/t3_rv.elf" --ordinal 0 --regions 1 --scalars 1 --scalar-result >/dev/null
sh "$COMPILER" "$TMP/t3_man.gs" "$TMP/t3_man.elf" --ordinal 0 --regions 1 --scalars 1 --scalar-result >/dev/null
check_zero_libc "$TMP/t3_rv.elf"
s3rv="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t3_rv.elf")"
s3m="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t3_man.elf")"
sz3rv="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t3_rv.elf")"
sz3m="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t3_man.elf")"
[ "$sz3rv" = "$sz3m" ] && ok "t3_array_size_delta_0 (B vs B)" || fail "t3_size" "B != B"
[ "$s3rv" = "$s3m" ] && ok "t3_array_sha256_identical" || fail "t3_sha" "rv=$s3rv man=$s3m"

v3rv="$(run_reg_scalar_s1 "$TMP/t3_rv.elf" 8 1 2 3 4 5 6 7 100 1)"
[ "$v3rv" = "107" ] && ok "t3_array_runtime ($v3rv)" || fail "t3_array_runtime" "got $v3rv expected 107"

# =========================================================================
# 4. View base offset (`@ 4`)
# =========================================================================
cat > "$TMP/t4_rv.gs" << 'EOF'
record Header {
  op: 0,
  seq: 2,
}
view tail: Header = buf @ 4;
fn read_tail(buf: ints) -> int = tail.op + tail.seq;
EOF

cat > "$TMP/t4_man.gs" << 'EOF'
fn read_tail(buf: ints) -> int = ints_get(buf, 4, 0) + ints_get(buf, 6, 0);
EOF

sh "$COMPILER" "$TMP/t4_rv.gs" "$TMP/t4_rv.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result >/dev/null
sh "$COMPILER" "$TMP/t4_man.gs" "$TMP/t4_man.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result >/dev/null
s4rv="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t4_rv.elf")"
s4m="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t4_man.elf")"
[ "$s4rv" = "$s4m" ] && ok "t4_base_off_sha256_identical" || fail "t4_sha" "rv=$s4rv man=$s4m"
v4rv="$(run_reg_scalar "$TMP/t4_rv.elf" 7 0 0 0 0 11 0 31)"
[ "$v4rv" = "42" ] && ok "t4_base_off_runtime ($v4rv)" || fail "t4_base_off_runtime" "got $v4rv expected 42"

# =========================================================================
# 5. Packed bitfield READ (0:1, 1:3, 4:4, and top byte 56:8)
# =========================================================================
cat > "$TMP/t5_rv.gs" << 'EOF'
record Frame {
  flags: 0 {
    is_ack: 0:1,
    priority: 1:3,
    version: 4:4,
    tag: 24:8,
  },
}
view frm: Frame = buf;
fn unpack_flags(buf: ints) -> int = frm.is_ack + frm.priority * 10 + frm.version * 100 + frm.tag * 10000;
EOF

cat > "$TMP/t5_man.gs" << 'EOF'
fn unpack_flags(buf: ints) -> int =
  (ints_get(buf, 0, 0) & 1) +
  ((ints_get(buf, 0, 0) >> 1) & 7) * 10 +
  ((ints_get(buf, 0, 0) >> 4) & 15) * 100 +
  ((ints_get(buf, 0, 0) >> 24) & 255) * 10000;
EOF

sh "$COMPILER" "$TMP/t5_rv.gs" "$TMP/t5_rv.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result >/dev/null
sh "$COMPILER" "$TMP/t5_man.gs" "$TMP/t5_man.elf" --ordinal 0 --regions 1 --scalars 0 --scalar-result >/dev/null
check_zero_libc "$TMP/t5_rv.elf"
s5rv="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t5_rv.elf")"
s5m="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TMP/t5_man.elf")"
sz5rv="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t5_rv.elf")"
sz5m="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$TMP/t5_man.elf")"
[ "$sz5rv" = "$sz5m" ] && ok "t5_bf_read_size_delta_0 (B vs B)" || fail "t5_size" "B != B"
[ "$s5rv" = "$s5m" ] && ok "t5_bf_read_sha256_identical" || fail "t5_sha" "rv=$s5rv man=$s5m"

# flags = is_ack(1) | (priority=5 << 1) | (version=9 << 4) | (tag=2 << 56)
#       = 1 + 10 + 144 + 144115188075855872 = 33554587
v5rv="$(run_reg_scalar "$TMP/t5_rv.elf" 1 33554587)"
# Expected: 1 + 5*10 + 9*100 + 2*10000 = 20951
[ "$v5rv" = "20951" ] && ok "t5_bf_read_runtime ($v5rv)" || fail "t5_bf_read_runtime" "got $v5rv expected 20951"

# =========================================================================
# 6. Packed bitfield WRITE (read-modify-write preserves adjacent bits!)
# =========================================================================
cat > "$TMP/t6_rv.gs" << 'EOF'
record Frame {
  flags: 0 {
    is_ack: 0:1,
    priority: 1:3,
    version: 4:4,
  },
}
view frm: Frame = buf;
view frm2: Frame = b2;
fn set_prio_and_read(buf: ints, p: int) -> int =
  let b2 = frm.priority = p in frm2.flags;
EOF

sh "$COMPILER" "$TMP/t6_rv.gs" "$TMP/t6_rv.elf" --ordinal 0 --regions 1 --scalars 1 --scalar-result >/dev/null
check_zero_libc "$TMP/t6_rv.elf"
# Initial: is_ack=1, prio=2 (4), ver=9 (144) => 149. Set prio=5 (10) => 1 + 10 + 144 = 155!
v6rv="$(run_reg_scalar_s1 "$TMP/t6_rv.elf" 1 149 5)"
[ "$v6rv" = "155" ] && ok "t6_bf_write_rmw ($v6rv)" || fail "t6_bf_write_rmw" "got $v6rv expected 155"
# Also check masking overflow: p=13 (0b1101) masked to 3 bits => 5 (0b101) => 155!
v6m="$(run_reg_scalar_s1 "$TMP/t6_rv.elf" 1 149 13)"
[ "$v6m" = "155" ] && ok "t6_bf_write_mask ($v6m)" || fail "t6_bf_write_mask" "got $v6m expected 155"

# =========================================================================
# 7. Comment / string immunity
# =========================================================================
cat > "$TMP/t7_imm.gs" << 'EOF'
// record Bad { x: 0, }
// view v: Bad = buf;
fn ok_fn(x: int) -> int = x + 42;
EOF
sh "$COMPILER" "$TMP/t7_imm.gs" "$TMP/t7_imm.elf" --ordinal 0 --regions 0 --scalars 1 --scalar-result >/dev/null
ok "t7_comment_immunity"

# =========================================================================
# 8. Negative fail-closed diagnostics
# =========================================================================
cat > "$TMP/n_unk_field.gs" << 'EOF'
record H { op: 0, }
view h: H = b;
fn f(b: ints) -> int = h.nope;
EOF
check_neg "unknown_field" "E_RECORD_UNKNOWN_FIELD" "$TMP/n_unk_field.gs"

cat > "$TMP/n_dup_field.gs" << 'EOF'
record H { op: 0, op: 1, }
fn f(b: ints) -> int = 0;
EOF
check_neg "dup_word_field" "E_RECORD_DUP_FIELD" "$TMP/n_dup_field.gs"

cat > "$TMP/n_dup_bf.gs" << 'EOF'
record H { flags: 0 { a: 0:1, a: 1:1 } }
fn f(b: ints) -> int = 0;
EOF
check_neg "dup_bf_field" "E_RECORD_DUP_FIELD" "$TMP/n_dup_bf.gs"

cat > "$TMP/n_dup_rec.gs" << 'EOF'
record H { op: 0, }
record H { op: 0, }
fn f(b: ints) -> int = 0;
EOF
check_neg "dup_record" "E_RECORD_DUP_NAME" "$TMP/n_dup_rec.gs"

cat > "$TMP/n_dup_view.gs" << 'EOF'
record H { op: 0, }
view h: H = b;
view h: H = b;
fn f(b: ints) -> int = 0;
EOF
check_neg "dup_view" "E_RECORD_DUP_VIEW" "$TMP/n_dup_view.gs"

cat > "$TMP/n_unk_type.gs" << 'EOF'
view h: Missing = b;
fn f(b: ints) -> int = 0;
EOF
check_neg "unknown_type" "E_RECORD_UNKNOWN_TYPE" "$TMP/n_unk_type.gs"

cat > "$TMP/n_bf_overlap.gs" << 'EOF'
record H { flags: 0 { a: 0:4, b: 3:2 } }
fn f(b: ints) -> int = 0;
EOF
check_neg "bf_overlap" "E_RECORD_BITFIELD_OVERLAP" "$TMP/n_bf_overlap.gs"

cat > "$TMP/n_bf_range_w0.gs" << 'EOF'
record H { flags: 0 { a: 0:0 } }
fn f(b: ints) -> int = 0;
EOF
check_neg "bf_width_zero" "E_RECORD_BITFIELD_RANGE" "$TMP/n_bf_range_w0.gs"

cat > "$TMP/n_bf_range_over.gs" << 'EOF'
record H { flags: 0 { a: 60:8 } }
fn f(b: ints) -> int = 0;
EOF
check_neg "bf_exceeds_64" "E_RECORD_BITFIELD_RANGE" "$TMP/n_bf_range_over.gs"

cat > "$TMP/n_stride_small.gs" << 'EOF'
record H stride 2 { a: 0, b: 2, }
fn f(b: ints) -> int = 0;
EOF
check_neg "stride_too_small" "E_RECORD_ALIGN" "$TMP/n_stride_small.gs"

cat > "$TMP/n_dup_off.gs" << 'EOF'
record H { a: 1, b: 1, }
fn f(b: ints) -> int = 0;
EOF
check_neg "dup_word_offset" "E_RECORD_ALIGN" "$TMP/n_dup_off.gs"

cat > "$TMP/n_idx_single.gs" << 'EOF'
record H { a: 0, }
view h: H = b;
fn f(b: ints) -> int = h[0].a;
EOF
check_neg "index_non_array" "E_RECORD_INDEX_KIND" "$TMP/n_idx_single.gs"

cat > "$TMP/n_noidx_arr.gs" << 'EOF'
record H { a: 0, }
view h: H[] = b;
fn f(b: ints) -> int = h.a;
EOF
check_neg "array_missing_index" "E_RECORD_INDEX_KIND" "$TMP/n_noidx_arr.gs"

printf '\nGS_RECORD_VIEW_TEST: PASS=%d FAIL=%d\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
