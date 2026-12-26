#!/bin/sh
# Standalone self-contained seccomp-BPF ELF verification (zero-libc, no external launcher).
#   1. Generates classic BPF C header directly from examples/cap-io-service/manifest.json
#      in BOTH strict `pure-kv` and full `manifest` (cap_mask=27) profiles.
#   2. Verifies deterministic generation (identical SHA-256 across 2 clean runs).
#   3. Verifies fail-closed rejection of forbidden capability (cap:exec).
#   4. Compiles freestanding zero-libc ELFs (INTERP=0 DYN=0 NEEDED=0).
#   5. Runs real Linux kernel enforcement tests:
#      - pure-kv profile: positive epoll+mmap(RW) + 5/5 -EPERM denials
#        (execve, ptrace, socket, openat, mmap(PROT_EXEC))
#      - manifest profile (cap_mask=27): positive epoll+mmap(RW) + hard denials
#        (execve, ptrace, socket(AF_UNIX), bpf, mmap(PROT_EXEC))
# Emits: GS_CAP_BPF_STANDALONE=PASS ...
set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
GEN="$SCRIPT_DIR/gs-cap-bpf-gen.sh"
MANIFEST="$ROOT_DIR/examples/cap-io-service/manifest.json"
SRC="$ROOT_DIR/examples/cap-io-service/cap_io_bpf_standalone.c"

for f in "$GEN" "$MANIFEST" "$SRC"; do
  [ -f "$f" ] || { echo "GS_CAP_BPF_STANDALONE=FAIL missing=$f" >&2; exit 1; }
done
if ! command -v gcc >/dev/null 2>&1; then
  echo "GS_CAP_BPF_STANDALONE=FAIL reason=missing_gcc" >&2
  exit 1
fi

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.cap-bpf-standalone-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

sha256_file() {
  set -- $("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$1")
  printf '%s\n' "$1"
}

hdr_u32() {
  while IFS= read -r _l || [ -n "$_l" ]; do
    case "$_l" in
      "#define $2 "[0-9]*|"#define $2	"[0-9]*)
        _r="${_l#\#define $2}"
        _r="${_r#"${_r%%[! 	]*}"}"
        _r="${_r%%[!0-9]*}"
        printf '%s\n' "$_r"
        break
        ;;
    esac
  done < "$1"
}

# 1. Fail-closed negative manifest test
BAD_MANIFEST="$WORK/bad-manifest.json"
printf '{"name":"bad","caps":["cap:http1","cap:exec"]}\n' > "$BAD_MANIFEST"
if sh "$GEN" "$BAD_MANIFEST" "$WORK/bad.h" >/dev/null 2>&1; then
  echo "GS_CAP_BPF_STANDALONE=FAIL reason=bad_manifest_allowed" >&2
  exit 1
fi
[ ! -e "$WORK/bad.h" ] || { echo "GS_CAP_BPF_STANDALONE=FAIL reason=bad_manifest_emitted_header" >&2; exit 1; }

# 2. Deterministic header generation (pure-kv & manifest)
mkdir -p "$WORK/pure1" "$WORK/pure2" "$WORK/man1" "$WORK/man2"
sh "$GEN" "$MANIFEST" "$WORK/pure1/gs_cap_bpf_gen.h" --profile pure-kv
sh "$GEN" "$MANIFEST" "$WORK/pure2/gs_cap_bpf_gen.h" --profile pure-kv
sh "$GEN" "$MANIFEST" "$WORK/man1/gs_cap_bpf_gen.h"  --profile manifest
sh "$GEN" "$MANIFEST" "$WORK/man2/gs_cap_bpf_gen.h"  --profile manifest

SHA_P1="$(sha256_file "$WORK/pure1/gs_cap_bpf_gen.h")"
SHA_P2="$(sha256_file "$WORK/pure2/gs_cap_bpf_gen.h")"
SHA_M1="$(sha256_file "$WORK/man1/gs_cap_bpf_gen.h")"
SHA_M2="$(sha256_file "$WORK/man2/gs_cap_bpf_gen.h")"
[ "$SHA_P1" = "$SHA_P2" ] || { echo "GS_CAP_BPF_STANDALONE=FAIL reason=nondet_pure_hdr" >&2; exit 1; }
[ "$SHA_M1" = "$SHA_M2" ] || { echo "GS_CAP_BPF_STANDALONE=FAIL reason=nondet_manifest_hdr" >&2; exit 1; }

PURE_INSNS="$(hdr_u32 "$WORK/pure1/gs_cap_bpf_gen.h" GS_CAP_BPF_INSNS)"
PURE_BYTES="$(hdr_u32 "$WORK/pure1/gs_cap_bpf_gen.h" GS_CAP_BPF_BYTES)"
MAN_INSNS="$(hdr_u32 "$WORK/man1/gs_cap_bpf_gen.h" GS_CAP_BPF_INSNS)"
MAN_BYTES="$(hdr_u32 "$WORK/man1/gs_cap_bpf_gen.h" GS_CAP_BPF_BYTES)"

# 3. Compile freestanding zero-libc ELFs twice & assert zero-libc + determinism
CFLAGS="-nostdlib -static -Os -ffreestanding -fno-builtin -fno-stack-protector -fno-asynchronous-unwind-tables"
gcc $CFLAGS -I"$WORK/pure1" "$SRC" -o "$WORK/pure1.elf"
gcc $CFLAGS -I"$WORK/pure2" "$SRC" -o "$WORK/pure2.elf"
gcc $CFLAGS -I"$WORK/man1"  "$SRC" -o "$WORK/man1.elf"
gcc $CFLAGS -I"$WORK/man2"  "$SRC" -o "$WORK/man2.elf"

ELF_P1="$(sha256_file "$WORK/pure1.elf")"
ELF_P2="$(sha256_file "$WORK/pure2.elf")"
ELF_M1="$(sha256_file "$WORK/man1.elf")"
ELF_M2="$(sha256_file "$WORK/man2.elf")"
[ "$ELF_P1" = "$ELF_P2" ] || { echo "GS_CAP_BPF_STANDALONE=FAIL reason=nondet_pure_elf" >&2; exit 1; }
[ "$ELF_M1" = "$ELF_M2" ] || { echo "GS_CAP_BPF_STANDALONE=FAIL reason=nondet_manifest_elf" >&2; exit 1; }

OPS_ORACLE="$ROOT_DIR/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_CAP_BPF_STANDALONE=FAIL reason=missing_oracle" >&2; exit 1; }
_p32() { _v="$1"; printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"; }
for e in "$WORK/pure1.elf" "$WORK/man1.elf"; do
  _i="$(readelf -lW "$e" 2>/dev/null | grep -c 'INTERP' || true)"
  _d="$(readelf -SW "$e" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  _n="$(readelf -dW "$e" 2>/dev/null | grep -c 'NEEDED' || true)"
  _res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
    echo "GS_CAP_BPF_STANDALONE=FAIL reason=not_zero_libc elf=$e rc=${1:-?} ok=${2:-?}" >&2
    exit 1
  fi
done

PURE_ELF_BYTES="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$WORK/pure1.elf")"
MAN_ELF_BYTES="$("$SCRIPT_DIR/pure-gs/gs_fsize.elf" "$WORK/man1.elf")"

# 4. Run real kernel enforcement tests (no external seccomp runner)
expect_out() {
  _bin="$1"; _mode="$2"; _want="$3"; _label="$4"
  _got="$("$_bin" "$_mode")"
  if [ "$_got" != "$_want" ]; then
    echo "GS_CAP_BPF_STANDALONE=FAIL case=$_label got=$_got want=$_want" >&2
    exit 1
  fi
}

# Strict pure-kv profile: positive + 5/5 -EPERM
expect_out "$WORK/pure1.elf" k "OK=STANDALONE_BPF_ACTIVE"  pure_pos
expect_out "$WORK/pure1.elf" e "DENY=EXECVE_EPERM"         pure_deny_execve
expect_out "$WORK/pure1.elf" p "DENY=PTRACE_EPERM"         pure_deny_ptrace
expect_out "$WORK/pure1.elf" s "DENY=SOCKET_EPERM"         pure_deny_socket
expect_out "$WORK/pure1.elf" o "DENY=OPENAT_EPERM"         pure_deny_openat
expect_out "$WORK/pure1.elf" x "DENY=PROT_EXEC_EPERM"      pure_deny_protexec

# Full manifest profile (cap_mask=27): positive + hard denies + AF_UNIX deny
expect_out "$WORK/man1.elf"  k "OK=STANDALONE_BPF_ACTIVE"  man_pos
expect_out "$WORK/man1.elf"  e "DENY=EXECVE_EPERM"         man_deny_execve
expect_out "$WORK/man1.elf"  p "DENY=PTRACE_EPERM"         man_deny_ptrace
expect_out "$WORK/man1.elf"  u "DENY=SOCKET_UNIX_EPERM"    man_deny_sock_unix
expect_out "$WORK/man1.elf"  b "DENY=BPF_EPERM"            man_deny_bpf
expect_out "$WORK/man1.elf"  x "DENY=PROT_EXEC_EPERM"      man_deny_protexec

printf "GS_CAP_BPF_STANDALONE=PASS pure_elf=%sB pure_bpf=%sinsns/%sB man_elf=%sB man_bpf=%sinsns/%sB neg_eperm=5/5 manifest_cap27=PASS det=1 zero_libc=1 bad_manifest=REJECTED\n" "$PURE_ELF_BYTES" "$PURE_INSNS" "$PURE_BYTES" "$MAN_ELF_BYTES" "$MAN_INSNS" "$MAN_BYTES"
