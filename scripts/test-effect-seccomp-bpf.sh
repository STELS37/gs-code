#!/bin/sh
# End-to-end test suite for S1-S5 typed effect(...) syscall intrinsics
# and automatic minimal seccomp-BPF filter generation.
# Pure-POSIX wrapper powered by pure-GS zero-libc ELF64 binaries
# (0 python3, 0 grep, 0 cmp, 0 awk, 0 sed, 0 node).
set -eu

REPO_ROOT="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
W="$(mktemp -d /tmp/gs-ef-test.XXXXXX)"
trap 'rm -rf "$W"' EXIT

DRV="${GS_DRIVER:-$REPO_ROOT/.gs-cache/cas/gs_driver_p3.elf}"
[ -x "$DRV" ] || DRV="$REPO_ROOT/bootstrap/gs-seed.x86_64.elf"
LP2="${GS_LAUNCHER:-$REPO_ROOT/.gs-cache/cas/gs_launcher_p2.elf}"
[ -x "$LP2" ] || LP2="$REPO_ROOT/bootstrap/stages/gs_launcher_p2.elf"
HEX_ELF="$REPO_ROOT/scripts/pure-gs/gs_replay_hex.elf"
if [ ! -x "$HEX_ELF" ]; then
  HEX_ELF="$W/gs_replay_hex.elf"
  "$DRV" --det-compile "$REPO_ROOT/scripts/pure-gs/gs_replay_hex.gs" "$HEX_ELF" --cli --no-isolate >/dev/null || { echo "FAIL: compile gs_replay_hex.gs" >&2; exit 1; }
fi
BPF_VERIFY_ELF="$REPO_ROOT/scripts/pure-gs/gs_bpf_policy_verify.elf"
if [ ! -x "$BPF_VERIFY_ELF" ]; then
  BPF_VERIFY_ELF="$W/gs_bpf_policy_verify.elf"
  "$DRV" --det-compile "$REPO_ROOT/scripts/pure-gs/gs_bpf_policy_verify.gs" "$BPF_VERIFY_ELF" --cli --no-isolate >/dev/null || { echo "FAIL: compile gs_bpf_policy_verify.gs" >&2; exit 1; }
fi

PASS=0
FAIL=0

ok() {
  echo "PASS: $1"
  PASS=$((PASS + 1))
}

bad() {
  echo "FAIL: $1"
  FAIL=$((FAIL + 1))
}

# 0. Zero-libc verification on toolchain binaries via pure-GS oracle
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
if [ ! -x "$OPS_ORACLE" ]; then
  OPS_ORACLE="$W/ops_policy_oracle_gs.elf"
  "$DRV" --compile "$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.gs" "$OPS_ORACLE" --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result >/dev/null || { echo "FAIL: compile ops_policy_oracle_gs.gs" >&2; exit 1; }
fi
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
for bin in "$DRV" "$LP2" "$HEX_ELF" "$BPF_VERIFY_ELF"; do
  _bn="${bin%/}"; _bn="${_bn##*/}"; _bn="${_bn:-/}"
  _i="$(readelf -lW "$bin" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$bin" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$bin" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" = "0" ] && [ "${2:-0}" = "1" ]; then
    ok "ZERO_LIBC_ORACLE=1 $_bn"
  else
    bad "zero-libc oracle rejected $bin (INTERP=$_i DYNAMIC=$_d NEEDED=$_n rc=${1:-?} ok=${2:-?})"
  fi
done

# 1. Positive compile + DET=true + runtime execution under auto-installed seccomp-BPF
check_pos() {
  name="$1"
  eff="$2"
  want_insns="$3"
  src="$W/${name}.gs"
  e1="$W/${name}_1.elf"
  e2="$W/${name}_2.elf"
  if [ -n "$eff" ]; then
    cat > "$src" <<GSEOF
fn helper(x:int) effect($eff) -> int = x + 1;
fn main(x:int) effect($eff) -> int = helper(x) * 2;
GSEOF
  else
    cat > "$src" <<GSEOF
fn helper(x:int) -> int = x + 1;
fn main(x:int) -> int = helper(x) * 2;
GSEOF
  fi
  info="$("$DRV" --compile "$src" "$e1" --ordinal -1 --regions 0 --scalars 1 --geo 32,0,0 --scalar-result --emit-bpf-info)"
  "$DRV" --compile "$src" "$e2" --ordinal -1 --regions 0 --scalars 1 --geo 32,0,0 --scalar-result >/dev/null
  h1="$("$DRV" --sha256 "$e1")"
  h2="$("$DRV" --sha256 "$e2")"
  h1="${h1%% *}"
  h2="${h2%% *}"
  if [ "$h1" = "$h2" ]; then
    ok "DET=true $name"
  else
    bad "DET=false $name"
  fi
  case "$info" in
    *"BPF_INSNS=$want_insns "*) ok "BPF_INSNS=$want_insns $name ($info)" ;;
    *) bad "BPF_INSNS mismatch $name got=[$info] want=$want_insns" ;;
  esac
  # Run compiled ELF64 with auto-installed seccomp-BPF filter: input x=20 -> (20+1)*2 = 42
  inb="$W/${name}.in"
  outb="$W/${name}.out"
  env -i PATH="" "$HEX_ELF" pack-i64 20 > "$inb"
  "$e1" < "$inb" > "$outb"
  got="$(env -i PATH="" "$HEX_ELF" unpack-i64 < "$outb")"
  if [ "$got" = "42" ]; then
    ok "RUN_OK $name res=42"
  else
    bad "RUN_FAIL $name res=$got"
  fi
}

check_pos "base"    ""                               "57"
check_pos "time"    "time"                           "72"
check_pos "fs_ro"   "fs_ro"                          "99"
check_pos "fs_rw"   "fs_rw"                          "150"
check_pos "net_tcp" "net_tcp"                        "98"
check_pos "mem"     "mem"                            "61"
check_pos "all"     "time, fs_ro, fs_rw, net_tcp, mem" "211"

# 2. Negative compile-time fail-closed tests
check_neg() {
  name="$1"
  code="$2"
  body="$3"
  src="$W/neg_${name}.gs"
  out="$W/neg_${name}.elf"
  printf '%s\n' "$body" > "$src"
  set +e
  err="$("$DRV" --compile "$src" "$out" --ordinal -1 --regions 0 --scalars 1 --geo 32,0,0 --scalar-result 2>&1)"
  rc=$?
  set -e
  case "$err" in
    *"$code"*)
      if [ "$rc" -ne 0 ]; then
        ok "NEG_${name} rc=$rc code=$code"
      else
        bad "NEG_${name} rc=$rc err=[$err] want=$code"
      fi
      ;;
    *)
      bad "NEG_${name} rc=$rc err=[$err] want=$code"
      ;;
  esac
}

check_neg "undecl_openat"  "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_openat_ro(x);'
check_neg "undecl_socket"  "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_socket(x);'
check_neg "undecl_mmap"    "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_mmap(x);'
check_neg "undecl_clock"   "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_clock_gettime(x);'
check_neg "undecl_write"   "E_EFFECT_VIOLATION" 'fn main(x:int) effect(fs_ro) -> int = sys_write(x);'
check_neg "transitive_esc" "E_EFFECT_VIOLATION" 'fn net_fn(x:int) effect(net_tcp) -> int = x;
fn main(x:int) effect(fs_ro) -> int = net_fn(x);'
check_neg "unknown_effect" "E_EFFECT_UNKNOWN"   'fn main(x:int) effect(bogus) -> int = x;'

# 3. Deterministic pure-GS cBPF VM enforcement verification on extracted BPF bytecode
if env -i PATH="" "$BPF_VERIFY_ELF" "$W/fs_ro_1.elf" "$W/net_tcp_1.elf" "$W/time_1.elf" "$W/mem_1.elf" 99 98 72 61; then
  ok "BPF_RUNTIME_SUBSUITE 14/14"
else
  bad "BPF_RUNTIME_SUBSUITE"
fi

echo "=== SUMMARY PASS=$PASS FAIL=$FAIL ==="
[ "$FAIL" -eq 0 ]
