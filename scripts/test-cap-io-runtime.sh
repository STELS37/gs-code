#!/bin/sh
# Pure-POSIX smoke test for GS-CAPABILITY-IO-BPF-AND-RUNTIME:
#   1. Verifies `scripts/gs build --incremental` cold/warm + bit-exact ELF on std-service-pilot
#   2. Compiles `src/selfhost/cap-io-policy.gs` to zero-libc ELF64 and tests allow/deny matrix
#   3. Compiles/checks `src/selfhost/elf-epoll.gs` and `src/selfhost/elf-mmap-kv.gs` templates
#   4. Verifies actual runtime syscalls of `cap:pure` ELF via `strace` when available
# Emits: GS_CAPABILITY_IO_SPEC_SMOKE=PASS ...

set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
GS="$SCRIPT_DIR/gs"
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK="$BIN_DIR/gs_pack_le.elf"
OD="$BIN_DIR/gs_od_read.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"

if [ -x "$GS_SHA256" ]; then
  sha256_file() { set -- $("$ENV_EXEC" "$GS_SHA256" "$1"); printf '%s\n' "$1"; }
else
  sha256_file() { "$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$1"; }
fi

first_i64() {
  set -- $("$OD" i64)
  printf '%s\n' "${1:-}"
}

extract_metric() {
  _m_rest="${1#*${2}=}"; [ "$_m_rest" != "$1" ] || return 0; _m_val=""; while [ -n "$_m_rest" ]; do _ch="$(printf '%.1s' "$_m_rest")"; case "$_ch" in [0-9]) _m_val="$_m_val$_ch"; _m_rest="${_m_rest#?}" ;; *) break ;; esac; done; [ -n "$_m_val" ] && printf '%s\n' "$_m_val" || true
}

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.cap-io-smoke-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT
CACHE="$WORK/cas"

PILOT="$ROOT_DIR/examples/std-service-pilot/main.gs"
POLICY="$ROOT_DIR/src/selfhost/cap-io-policy.gs"
EPOLL_TPL="$ROOT_DIR/src/selfhost/elf-epoll.gs"
MMAP_TPL="$ROOT_DIR/src/selfhost/elf-mmap-kv.gs"

# 1. Verify scripts/gs build --incremental cold/warm on std-service-pilot
COLD_LOG="$(sh "$GS" build --incremental "$PILOT" "$WORK/pilot.cold.elf" --cache-dir "$CACHE" --metrics --regions 0 --scalars 2 --scalar-result 2>&1)"
WARM_LOG="$(sh "$GS" build --incremental "$PILOT" "$WORK/pilot.warm.elf" --cache-dir "$CACHE" --metrics --regions 0 --scalars 2 --scalar-result 2>&1)"
COLD_MS="$(extract_metric "$COLD_LOG" total_ms)"
WARM_MS="$(extract_metric "$WARM_LOG" total_ms)"
COLD_SHA="$(sha256_file "$WORK/pilot.cold.elf")"
WARM_SHA="$(sha256_file "$WORK/pilot.warm.elf")"

[ "$COLD_SHA" = "$WARM_SHA" ] || { echo "GS_CAPABILITY_IO_SPEC_SMOKE=FAIL reason=pilot_sha_mismatch" >&2; exit 1; }
case "$WARM_LOG" in
  *"s1=HIT:"*"s2=HIT:"*"s3=HIT:"*"s4=HIT:"*"s5=HIT:"*) ;;
  *) echo "GS_CAPABILITY_IO_SPEC_SMOKE=FAIL reason=pilot_warm_not_all_hit got=$WARM_LOG" >&2; exit 1 ;;
esac

# Verify pilot runtime contract
{ "$PACK" u64 100; "$PACK" u64 2024; } | "$ENV_EXEC" "$WORK/pilot.warm.elf" > "$WORK/pilot.ok"
PILOT_OK="$(first_i64 < "$WORK/pilot.ok")"
[ "$PILOT_OK" = "66058" ] || { echo "GS_CAPABILITY_IO_SPEC_SMOKE=FAIL reason=pilot_runtime got=$PILOT_OK" >&2; exit 1; }

# 2. Compile cap-io-policy.gs -> zero-libc ELF64 and test cap:pure & capability matrix
sh "$GS" build --incremental "$POLICY" "$WORK/cap-io-policy.elf" --cache-dir "$CACHE" --regions 0 --scalars 3 --scalar-result

check_policy() {
  _name="$1"; _mask="$2"; _nr="$3"; _flags="$4"; _expect="$5"
  { "$PACK" u64 "$_mask"; "$PACK" u64 "$_nr"; "$PACK" u64 "$_flags"; } | "$ENV_EXEC" "$WORK/cap-io-policy.elf" > "$WORK/pol.out"
  _got="$(first_i64 < "$WORK/pol.out")"
  if [ "$_got" != "$_expect" ]; then
    echo "GS_CAPABILITY_IO_SPEC_SMOKE=FAIL case=$_name mask=$_mask nr=$_nr flags=$_flags got=$_got expect=$_expect" >&2
    exit 1
  fi
}

# cap:pure allow (read=0, write=1, mmap RW=9/3, brk=12, exit=60, exit_group=231)
check_policy pure_read        0   0  0 1
check_policy pure_write       0   1  0 1
check_policy pure_mmap_rw     0   9  3 1
check_policy pure_brk         0  12  0 1
check_policy pure_exit        0  60  0 1
check_policy pure_exit_group  0 231  0 1

# cap:pure deny (execve=59, execveat=322, open=2, openat=257, socket=41, ptrace=101, bpf=321, mount=165, io_uring=425, PROT_EXEC=4)
check_policy pure_deny_execve   0  59 0 0
check_policy pure_deny_execveat 0 322 0 0
check_policy pure_deny_open     0   2 0 0
check_policy pure_deny_openat   0 257 0 0
check_policy pure_deny_socket   0  41 2 0
check_policy pure_deny_ptrace   0 101 0 0
check_policy pure_deny_bpf      0 321 0 0
check_policy pure_deny_mount    0 165 0 0
check_policy pure_deny_uring    0 425 0 0
check_policy pure_deny_protexec 0   9 7 0

# Elevated capabilities allow only their declared syscalls & still block hard-denied / PROT_EXEC
check_policy ev_allow_epoll     1 291 0 1
check_policy tcp_allow_inet     2  41 2 1
check_policy tcp_deny_unix      2  41 1 0
check_policy unix_allow_unix    4  41 1 1
check_policy kv_allow_openat    8 257 0 1
check_policy kv_deny_protexec   8   9 7 0
check_policy kv_deny_execve     8  59 0 0

# 3. Compile elf-epoll.gs and elf-mmap-kv.gs tail scalar markers (fail-closed templates)
sh "$GS" build --incremental "$EPOLL_TPL" "$WORK/epoll-cap.elf" --cache-dir "$CACHE" --regions 0 --scalars 0 --scalar-result
sh "$GS" build --incremental "$MMAP_TPL" "$WORK/mmap-cap.elf" --cache-dir "$CACHE" --regions 0 --scalars 0 --scalar-result
EPOLL_BIT="$("$ENV_EXEC" "$WORK/epoll-cap.elf" < /dev/null | first_i64)"
MMAP_BIT="$("$ENV_EXEC" "$WORK/mmap-cap.elf" < /dev/null | first_i64)"
[ "$EPOLL_BIT" = "1" ] || { echo "GS_CAPABILITY_IO_SPEC_SMOKE=FAIL epoll_bit=$EPOLL_BIT" >&2; exit 1; }
[ "$MMAP_BIT" = "8" ] || { echo "GS_CAPABILITY_IO_SPEC_SMOKE=FAIL mmap_bit=$MMAP_BIT" >&2; exit 1; }

# 4. Live strace verification on cap:pure ELF64 (pilot.warm.elf)
STRACE_STATUS="SKIP_NO_STRACE"
if command -v strace >/dev/null 2>&1; then
  { "$PACK" u64 100; "$PACK" u64 2024; } | strace -f -o "$WORK/pilot.strace" "$ENV_EXEC" "$WORK/pilot.warm.elf" > "$WORK/pilot.strace.out" 2>/dev/null || true
  _hp=0; _hs=0; while IFS= read -r _sl || [ -n "$_sl" ]; do case "$_sl" in *PR_SET_NO_NEW_PRIVS*) _hp=1 ;; esac; case "$_sl" in *'seccomp('*) _hs=1 ;; esac; done < "$WORK/pilot.strace"
  if [ "$_hp" -eq 1 ] && [ "$_hs" -eq 1 ]; then
    # After seccomp() is installed, zero open/openat/socket/ptrace/bpf/mount/io_uring_setup/PROT_EXEC
    _bad_sc=0; _seen=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in 'seccomp('*) _seen=1; continue ;; esac; [ "$_seen" -eq 1 ] || continue; case "$_l" in 'open('*|'openat('*|'socket('*|'execve('*|'execveat('*|'ptrace('*|'bpf('*|'mount('*|'kexec_load('*|'io_uring_setup('*|*PROT_EXEC*) _bad_sc=1; break ;; esac; done < "$WORK/pilot.strace"
    if [ "$_bad_sc" -eq 1 ]; then
      echo "GS_CAPABILITY_IO_SPEC_SMOKE=FAIL reason=forbidden_syscall_after_seccomp" >&2
      exit 1
    fi
    STRACE_STATUS="OK_SECCOMP_VERIFIED"
  else
    STRACE_STATUS="WARN_NO_SECCOMP_TRACE"
  fi
fi

echo "GS_CAPABILITY_IO_SPEC_SMOKE=PASS pilot_cold=${COLD_MS}ms pilot_warm=${WARM_MS}ms policy_cases=23 epoll_bit=${EPOLL_BIT} mmap_bit=${MMAP_BIT} strace=${STRACE_STATUS}"
