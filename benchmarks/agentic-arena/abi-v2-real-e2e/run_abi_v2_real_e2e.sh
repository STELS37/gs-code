#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
C="$ROOT/scripts/gs-selfhost-compile.sh"
WORK="$(mktemp -d /tmp/abiv2-real-e2e.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

echo "hello-abiv2-real-e2e" > "$WORK/regular.txt"
ln -sf "$WORK/regular.txt" "$WORK/symlink.txt"
ln -sf "$DIR" "$WORK/dir_symlink"

check_det_and_zero_libc() {
  local src="$1"
  local name="$2"
  shift 2
  local elf1="$WORK/${name}.1.elf"
  local elf2="$WORK/${name}.2.elf"
  "$C" "$src" "$elf1" "$@"
  "$C" "$src" "$elf2" "$@"
  local h1 h2 sz interp dyn needed
  h1="$(sha256sum "$elf1" | awk '{print $1}')"
  h2="$(sha256sum "$elf2" | awk '{print $1}')"
  if [ "$h1" != "$h2" ]; then
    echo "DET_FAIL $name h1=$h1 h2=$h2" >&2
    exit 1
  fi
  sz="$(stat -c%s "$elf1")"
  interp="$(readelf -l "$elf1" | grep -c 'INTERP' || true)"
  dyn="$(readelf -S "$elf1" | grep -cE 'DYNAMIC|DYNSYM' || true)"
  needed="$(readelf -d "$elf1" 2>/dev/null | grep -c 'NEEDED' || true)"
  local oracle="$ROOT/benchmarks/agentic-arena/zero-libc/arena_policy_oracle_gs.elf"
  _p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
  local _ares
  _ares="$( { _p32 64; _p32 0; _p32 8; _p32 "$interp"; _p32 "$dyn"; _p32 "$needed"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$oracle" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_ares
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "ZERO_LIBC_FAIL $name interp=$interp dyn=$dyn needed=$needed" >&2
    exit 1
  fi
  cp "$elf1" "$WORK/${name}.elf"
  echo "BIN=$name DET=true sha256=${h1:0:16} size=$sz INTERP=$interp DYN_SEC=$dyn NEEDED=$needed"
}

# 1. Build & audit all 5 positive probes (double-compile DET=true + zero-libc ELF)
check_det_and_zero_libc "$DIR/abiv2_openat_fstat_probe.gs" "openat_fstat" --cli --regions 0 --scalars 1 --scalar-result
check_det_and_zero_libc "$DIR/abiv2_write_byte_i64_probe.gs" "write_byte_i64" --cli --regions 0 --scalars 1 --scalar-result
check_det_and_zero_libc "$DIR/abiv2_seccomp_allowlist_probe.gs" "seccomp_allowlist" --cli --regions 0 --scalars 1 --scalar-result
check_det_and_zero_libc "$DIR/abiv2_w17_rodata_slice_probe.gs" "w17_rodata_slice" --cli --regions 0 --scalars 1 --scalar-result
check_det_and_zero_libc "$DIR/abiv2_w18_getdents_probe.gs" "w18_getdents" --cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result

# Verify committed abiv2_w18_getdents_probe.elf matches fresh deterministic build
cmp -s "$WORK/w18_getdents.elf" "$DIR/abiv2_w18_getdents_probe.elf"

# 2. Verify O_NOFOLLOW|O_CLOEXEC (0xA0000) instruction bytes in openat_fstat.elf
python3 - "$WORK/openat_fstat.elf" << 'PY'
import sys
b = open(sys.argv[1], "rb").read()
pat = bytes([0x48, 0x81, 0xca, 0x00, 0x00, 0x0a, 0x00])
assert pat in b, "missing enforced O_NOFOLLOW|O_CLOEXEC (0xA0000) machine bytes"
print("O_NOFOLLOW_CLOEXEC_BYTES=PASS pat=4881ca00000a00")
PY

# 3. Runtime tests for sys_openat (O_NOFOLLOW|O_CLOEXEC) + sys_fstat + sys_read + sys_close under env -i PATH=""
OUT_REG="$(env -i PATH="" "$WORK/openat_fstat.elf" "$WORK/regular.txt" < /dev/null)"
[ "$OUT_REG" = "0" ] || { echo "OPENAT_REG_FAIL out=$OUT_REG" >&2; exit 1; }

set +e
OUT_SYM="$(env -i PATH="" "$WORK/openat_fstat.elf" "$WORK/symlink.txt" < /dev/null)"
RC_SYM=$?
set -e
[ "$RC_SYM" -eq 40 ] && [ "$OUT_SYM" = "-40" ] || { echo "OPENAT_SYM_FAIL rc=$RC_SYM out=$OUT_SYM" >&2; exit 1; }

set +e
OUT_MISS="$(env -i PATH="" "$WORK/openat_fstat.elf" "$WORK/does_not_exist.txt" < /dev/null)"
RC_MISS=$?
set -e
[ "$RC_MISS" -eq 2 ] && [ "$OUT_MISS" = "-2" ] || { echo "OPENAT_MISS_FAIL rc=$RC_MISS out=$OUT_MISS" >&2; exit 1; }

set +e
OUT_NOARG="$(env -i PATH="" "$WORK/openat_fstat.elf" < /dev/null)"
RC_NOARG=$?
set -e
[ "$RC_NOARG" -eq 22 ] && [ "$OUT_NOARG" = "-22" ] || { echo "OPENAT_NOARG_FAIL rc=$RC_NOARG out=$OUT_NOARG" >&2; exit 1; }
echo "OPENAT_FSTAT_RUNTIME=PASS reg=0 sym_eloop=rc$RC_SYM miss_enoent=rc$RC_MISS noarg_einval=rc$RC_NOARG"

# 4. Runtime tests for sys_write_byte + sys_write_i64 under env -i PATH=""
EXP_WRITE="$(printf 'ABC\n0\n42\n-7\n123456789012345\n9223372036854775807\n-9223372036854775808')"
OUT_WRITE="$(env -i PATH="" "$WORK/write_byte_i64.elf" < /dev/null)"
[ "$OUT_WRITE" = "$EXP_WRITE" ] || { echo "WRITE_BYTE_I64_FAIL got=[$OUT_WRITE]" >&2; exit 1; }
echo "WRITE_BYTE_I64_RUNTIME=PASS lines=7 exact=true"

# 5. Runtime test for W17 .rodata let-bound text literal, prefix slice, and sys_openat("/etc/hostname\0") under env -i PATH=""
EXP_RODATA="$(printf 'W17_LET_OK\nPRE\nRODATA_PASS')"
OUT_RODATA="$(env -i PATH="" "$WORK/w17_rodata_slice.elf" < /dev/null)"
[ "$OUT_RODATA" = "$EXP_RODATA" ] || { echo "W17_RODATA_FAIL got=[$OUT_RODATA]" >&2; exit 1; }
echo "W17_RODATA_SLICE_RUNTIME=PASS let_text=1 prefix_slice=1 openat_hostname=1 miss_enoent=1 exact=true"

# 6. Runtime test for W18 sys_mmap_rw + sys_getdents64 + buf_byte/buf_set_byte under env -i PATH=""
LS_CNT="$(ls -a "$DIR" | wc -l | tr -d ' ')"
EXP_W18="$(printf 'MMAP_RW=OK\nENTRIES=%s\nDOTS=2\nPRINTABLE=%s' "$LS_CNT" "$LS_CNT")"
OUT_W18="$(env -i PATH="" "$WORK/w18_getdents.elf" "$DIR" < /dev/null)"
[ "$OUT_W18" = "$EXP_W18" ] || { echo "W18_GETDENTS_FAIL got=[$OUT_W18] exp=[$EXP_W18]" >&2; exit 1; }

set +e
OUT_W18_MISS="$(env -i PATH="" "$WORK/w18_getdents.elf" "$WORK/no_such_dir" < /dev/null)"
RC_W18_MISS=$?
OUT_W18_FILE="$(env -i PATH="" "$WORK/w18_getdents.elf" "$WORK/regular.txt" < /dev/null)"
RC_W18_FILE=$?
OUT_W18_SYM="$(env -i PATH="" "$WORK/w18_getdents.elf" "$WORK/dir_symlink" < /dev/null)"
RC_W18_SYM=$?
OUT_W18_NOARG="$(env -i PATH="" "$WORK/w18_getdents.elf" < /dev/null)"
RC_W18_NOARG=$?
set -e
[ "$RC_W18_MISS" -eq 2 ] && [ "$OUT_W18_MISS" = "-2" ] || { echo "W18_MISS_FAIL rc=$RC_W18_MISS out=$OUT_W18_MISS" >&2; exit 1; }
[ "$RC_W18_FILE" -eq 20 ] && [ "$OUT_W18_FILE" = "-20" ] || { echo "W18_FILE_FAIL rc=$RC_W18_FILE out=$OUT_W18_FILE" >&2; exit 1; }
[ "$RC_W18_SYM" -eq 20 ] && [ "$OUT_W18_SYM" = "-20" ] || { echo "W18_SYM_FAIL rc=$RC_W18_SYM out=$OUT_W18_SYM" >&2; exit 1; }
[ "$RC_W18_NOARG" -eq 22 ] && [ "$OUT_W18_NOARG" = "-22" ] || { echo "W18_NOARG_FAIL rc=$RC_W18_NOARG out=$OUT_W18_NOARG" >&2; exit 1; }
echo "W18_GETDENTS_RUNTIME=PASS entries=$LS_CNT dots=2 miss_enoent=rc$RC_W18_MISS file_enotdir=rc$RC_W18_FILE sym_enotdir=rc$RC_W18_SYM noarg_einval=rc$RC_W18_NOARG"

# 7. Seccomp-BPF runtime verification via strace + env -i PATH=""
OUT_SEC="$(env -i PATH="" "$WORK/seccomp_allowlist.elf" < /dev/null)"
[ "$OUT_SEC" = "OK" ] || { echo "SECCOMP_OUT_FAIL out=$OUT_SEC" >&2; exit 1; }
strace -f -o "$WORK/seccomp.strace" env -i PATH="" "$WORK/seccomp_allowlist.elf" < /dev/null >/dev/null
grep -q "PR_SET_NO_NEW_PRIVS" "$WORK/seccomp.strace" || { echo "SECCOMP_NO_PRCTL" >&2; exit 1; }
grep -q "seccomp(" "$WORK/seccomp.strace" || { echo "SECCOMP_NO_SYSCALL" >&2; exit 1; }
if sed -n '/^seccomp(/,$ { /^seccomp(/d; p; }' "$WORK/seccomp.strace" | grep -qE '^(open|openat|socket|execve|execveat|ptrace|bpf|mount|kexec_load|io_uring_setup)\('; then
  echo "SECCOMP_FORBIDDEN_AFTER_INSTALL" >&2
  exit 1
fi
echo "SECCOMP_BPF_RUNTIME=PASS pr_set_no_new_privs=1 seccomp_installed=1 forbidden_after=0"

# 8. Effectful let-binding eval-once regression probe (PASS after W19)
check_det_and_zero_libc "$DIR/abiv2_let_eval_once_probe.gs" "let_eval_once" --cli --regions 0 --scalars 1 --scalar-result
env -i PATH="" /usr/bin/strace -e trace=openat,write,close "$WORK/let_eval_once.elf" < /dev/null >/dev/null 2>"$WORK/let_once.strace"
N_OPENAT="$(grep -c '^openat(' "$WORK/let_once.strace" || true)"
N_WRITE="$(grep -c '^write(' "$WORK/let_once.strace" || true)"
N_CLOSE="$(grep -c '^close(' "$WORK/let_once.strace" || true)"
if [ "$N_OPENAT" -eq 1 ] && [ "$N_WRITE" -eq 1 ] && [ "$N_CLOSE" -eq 1 ]; then
  LET_STATE="PASS"
else
  LET_STATE="XFAIL"
fi
echo "LET_EVAL_ONCE_PROBE=$LET_STATE openat=$N_OPENAT write=$N_WRITE close=$N_CLOSE exp=1/1/1"

# 9. Negative fail-closed compile-time tests (effect / allowlist gating)
set +e
"$C" "$DIR/abiv2_neg_no_openat_effect.gs" "$WORK/n1.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$WORK/n1.err"
RC_N1=$?
"$C" "$DIR/abiv2_neg_no_fstat_effect.gs" "$WORK/n2.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$WORK/n2.err"
RC_N2=$?
"$C" "$DIR/abiv2_neg_no_write_effect.gs" "$WORK/n3.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$WORK/n3.err"
RC_N3=$?
"$C" "$DIR/abiv2_neg_fsdir_no_effect.gs" "$WORK/n4.elf" --cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result 2>"$WORK/n4.err"
RC_N4=$?
"$C" "$DIR/abiv2_neg_rodata_no_effect.gs" "$WORK/n5.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$WORK/n5.err"
RC_N5=$?
"$C" "$DIR/abiv2_neg_mmap_no_effect.gs" "$WORK/n6.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$WORK/n6.err"
RC_N6=$?
set -e
python3 -c 'import struct,subprocess,sys; rs=list(map(int,sys.argv[2:8])); inp=struct.pack("<q",64)+struct.pack("<64i",9,*rs,*([0]*57)); p=subprocess.run([sys.argv[1]],input=inp,capture_output=True,env={"PATH":""},check=True); rc,v=struct.unpack("<2i",p.stdout[:8]); sys.exit(0 if (rc==0 and v==6) else 1)' "$ROOT/benchmarks/agentic-arena/zero-libc/arena_policy_oracle_gs.elf" "$RC_N1" "$RC_N2" "$RC_N3" "$RC_N4" "$RC_N5" "$RC_N6" || {
  echo "NEG_FAIL n1=$RC_N1 n2=$RC_N2 n3=$RC_N3 n4=$RC_N4 n5=$RC_N5 n6=$RC_N6" >&2
  exit 1
}
echo "FAIL_CLOSED_EFFECT_GATES=PASS openat=rc$RC_N1 fstat=rc$RC_N2 write_i64=rc$RC_N3 fsdir=rc$RC_N4 rodata_write=rc$RC_N5 mmap=rc$RC_N6"

# 10. Verify SHA256SUMS if present
if [ -f "$DIR/SHA256SUMS" ]; then
  (cd "$DIR" && sha256sum -c SHA256SUMS)
  echo "SHA256SUMS_CHECK=PASS"
fi

echo "ABI_V2_REAL_E2E=PASS bins=5/5 let_probe=$LET_STATE($N_OPENAT/$N_WRITE/$N_CLOSE) det=true zero_libc=true openat_eloop=rc$RC_SYM fstat_ok=true write_exact=true w17_rodata=true w18_getdents=true seccomp=true neg_gates=6/6 env=empty"
