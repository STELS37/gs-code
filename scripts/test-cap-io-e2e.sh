#!/bin/sh
# End-to-end zero-libc Capability I/O smoke stand:
#   1. Builds examples/cap-io-service/main.gs via `scripts/gs build --incremental`
#      and verifies HTTP/1.1 + storage + cap_mask (200->sum, >4096->413, missing cap->403)
#   2. Verifies cap-io-policy.elf for cap:http1(16) + cap:event-loop(1) + cap:mmap-kv(8)
#      against hard-denied syscalls (execve, execveat, ptrace, bpf, mount, kexec_load, io_uring_setup)
#   3. Compiles freestanding zero-libc cap_io_mmap_kv_probe.elf (0 INTERP, 0 NEEDED)
#   4. Runs real Linux kernel epoll + mmap(RW, no PROT_EXEC) + seccomp-BPF positive & negative tests
#      (proving execve, ptrace, socket, openat, mmap+PROT_EXEC return -EPERM)
# Emits: GS_CAPABILITY_IO_E2E=PASS ...

set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
GS="$SCRIPT_DIR/gs"
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK="$BIN_DIR/gs_pack_le.elf"
OD="$BIN_DIR/gs_od_read.elf"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/gs-cap-io-e2e-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
CACHE="$WORK/cas"

SVC_SRC="$ROOT_DIR/examples/cap-io-service/main.gs"
SVC_MANIFEST="$ROOT_DIR/examples/cap-io-service/manifest.json"
PROBE_SRC="$ROOT_DIR/examples/cap-io-service/cap_io_mmap_kv_probe.c"
POLICY_SRC="$ROOT_DIR/src/selfhost/cap-io-policy.gs"

for f in "$GS" "$SVC_SRC" "$SVC_MANIFEST" "$PROBE_SRC" "$POLICY_SRC" "$ENV_EXEC" "$PACK" "$OD"; do
  [ -f "$f" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL missing=$f" >&2; exit 1; }
done

# 1. Build pure-GS HTTP/1.1 + mmap-KV service core via scripts/gs build --incremental --manifest
sh "$GS" build --incremental "$SVC_SRC" "$WORK/cap-io-service.elf" --cache-dir "$CACHE" --manifest "$SVC_MANIFEST" --regions 0 --scalars 3 --scalar-result

# 1b. Negative manifest test: forbidden capability cap:exec must fail closed (rc != 0) without creating ELF
BAD_MANIFEST="$WORK/bad-manifest.json"
cat > "$BAD_MANIFEST" << 'EOF'
{"name":"bad-svc","caps":["cap:http1","cap:exec"]}
EOF
if sh "$GS" build --incremental "$SVC_SRC" "$WORK/bad-svc.elf" --cache-dir "$CACHE" --manifest "$BAD_MANIFEST" --regions 0 --scalars 3 --scalar-result >/dev/null 2>&1; then
  echo "GS_CAPABILITY_IO_E2E=FAIL reason=bad_manifest_allowed" >&2
  exit 1
fi
if [ -e "$WORK/bad-svc.elf" ]; then
  echo "GS_CAPABILITY_IO_E2E=FAIL reason=bad_manifest_emitted_elf" >&2
  exit 1
fi
SVC_BYTES="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$WORK/cap-io-service.elf")"
OPS_ORACLE="$ROOT_DIR/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL reason=missing_oracle" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
_check_zl() {
  _i="$(readelf -lW "$1" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$1" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$1" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  [ "${1:-2}" = "0" ] && [ "${2:-0}" = "1" ]
}
if ! _check_zl "$WORK/cap-io-service.elf"; then
  echo "GS_CAPABILITY_IO_E2E=FAIL reason=svc_not_zero_libc" >&2
  exit 1
fi

check_svc() {
  _name="$1"; _method="$2"; _len="$3"; _mask="$4"; _expect="$5"
  { "$PACK" u64 "$_method"; "$PACK" u64 "$_len"; "$PACK" u64 "$_mask"; } | "$ENV_EXEC" "$WORK/cap-io-service.elf" > "$WORK/svc.out"
  _got="$("$OD" i64 < "$WORK/svc.out")"; read -r _got _ <<EOF
$_got
EOF
  if [ "$_got" != "$_expect" ]; then
    echo "GS_CAPABILITY_IO_E2E=FAIL svc_case=$_name got=$_got expect=$_expect" >&2
    exit 1
  fi
}

# cap_mask = 1 | 2 | 8 | 16 = 27
check_svc valid_post_caps27   2  100 27 65929
check_svc oversized_413       2 5000 27 413
check_svc missing_kv_cap_403  2  100 17 403
check_svc missing_http_403    2  100  9 403

# 2. Verify cap-io-policy.elf denies hard-denied syscalls even under full cap:http1+event-loop+mmap-kv (27)
sh "$GS" build --incremental "$POLICY_SRC" "$WORK/cap-io-policy.elf" --cache-dir "$CACHE" --regions 0 --scalars 3 --scalar-result
check_pol() {
  _name="$1"; _mask="$2"; _nr="$3"; _flags="$4"; _expect="$5"
  { "$PACK" u64 "$_mask"; "$PACK" u64 "$_nr"; "$PACK" u64 "$_flags"; } | "$ENV_EXEC" "$WORK/cap-io-policy.elf" > "$WORK/pol.out"
  _got="$("$OD" i64 < "$WORK/pol.out")"; read -r _got _ <<EOF
$_got
EOF
  if [ "$_got" != "$_expect" ]; then
    echo "GS_CAPABILITY_IO_E2E=FAIL pol_case=$_name mask=$_mask nr=$_nr got=$_got expect=$_expect" >&2
    exit 1
  fi
}
check_pol http1_allow_epoll_create 17 291 0 1
check_pol http1_deny_execve        27  59 0 0
check_pol http1_deny_execveat      27 322 0 0
check_pol http1_deny_ptrace        27 101 0 0
check_pol http1_deny_bpf           27 321 0 0
check_pol http1_deny_mount         27 165 0 0
check_pol http1_deny_kexec         27 246 0 0
check_pol http1_deny_io_uring      27 425 0 0
check_pol kv_deny_prot_exec        27   9 7 0

# 3. Compile freestanding zero-libc cap_io_mmap_kv_probe.elf
if ! command -v gcc >/dev/null 2>&1; then
  echo "GS_CAPABILITY_IO_E2E=FAIL reason=missing_gcc" >&2
  exit 1
fi
gcc -nostdlib -static -Os -ffreestanding -fno-builtin -fno-stack-protector -fno-asynchronous-unwind-tables \
  "$PROBE_SRC" -o "$WORK/cap_io_mmap_kv_probe.elf"
PROBE_BYTES="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$WORK/cap_io_mmap_kv_probe.elf")"
if ! _check_zl "$WORK/cap_io_mmap_kv_probe.elf"; then
  echo "GS_CAPABILITY_IO_E2E=FAIL reason=probe_not_zero_libc" >&2
  exit 1
fi

# 4. Positive + negative kernel seccomp-BPF enforcement tests
POS_OUT="$("$WORK/cap_io_mmap_kv_probe.elf" k)"
[ "$POS_OUT" = "OK=MMAP_KV_EPOLL_SECCOMP" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL pos_out=$POS_OUT" >&2; exit 1; }

NEG_E="$("$WORK/cap_io_mmap_kv_probe.elf" e)"
[ "$NEG_E" = "DENY=EXECVE_EPERM" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL neg_e=$NEG_E" >&2; exit 1; }

NEG_P="$("$WORK/cap_io_mmap_kv_probe.elf" p)"
[ "$NEG_P" = "DENY=PTRACE_EPERM" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL neg_p=$NEG_P" >&2; exit 1; }

NEG_S="$("$WORK/cap_io_mmap_kv_probe.elf" s)"
[ "$NEG_S" = "DENY=SOCKET_EPERM" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL neg_s=$NEG_S" >&2; exit 1; }

NEG_O="$("$WORK/cap_io_mmap_kv_probe.elf" o)"
[ "$NEG_O" = "DENY=OPENAT_EPERM" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL neg_o=$NEG_O" >&2; exit 1; }

NEG_X="$("$WORK/cap_io_mmap_kv_probe.elf" x)"
[ "$NEG_X" = "DENY=PROT_EXEC_EPERM" ] || { echo "GS_CAPABILITY_IO_E2E=FAIL neg_x=$NEG_X" >&2; exit 1; }

# Verify strace captures PR_SET_NO_NEW_PRIVS + seccomp on positive run
STRACE_TAG="SKIP"
if command -v strace >/dev/null 2>&1; then
  strace -o "$WORK/probe.strace" "$WORK/cap_io_mmap_kv_probe.elf" k >/dev/null 2>&1 || true
  _hp=0; _hs=0; while IFS= read -r _sl || [ -n "$_sl" ]; do case "$_sl" in *PR_SET_NO_NEW_PRIVS*) _hp=1 ;; esac; case "$_sl" in *"seccomp("*) _hs=1 ;; esac; done < "$WORK/probe.strace"
  if [ "$_hp" -eq 1 ] && [ "$_hs" -eq 1 ]; then
    STRACE_TAG="OK_SECCOMP_TRACED"
  else
    STRACE_TAG="WARN_NO_TRACE"
  fi
fi

echo "GS_CAPABILITY_IO_E2E=PASS svc_elf=${SVC_BYTES}B probe_elf=${PROBE_BYTES}B zero_libc=1 svc_cases=4 pol_cases=9 neg_eperm=5/5 strace=${STRACE_TAG}"
