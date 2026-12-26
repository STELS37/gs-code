#!/bin/sh
# Pure-POSIX zero-libc classic BPF (seccomp-bpf) C header generator from manifest.json.
# Reads "caps" from a GS capability manifest, validates fail-closed against the
# docs/CAPABILITY_IO_RUNTIME_SPEC.md allowlist, and emits a deterministic
# freestanding C header containing `struct sock_filter gs_cap_bpf_filter[]`
# and `gs_cap_install_seccomp_bpf()` (PR_SET_NO_NEW_PRIVS + SECCOMP_SET_MODE_FILTER).
#
# Usage:
#   sh scripts/gs-cap-bpf-gen.sh <manifest.json> [output.h] [--profile manifest|pure-kv]
#
# Exit non-zero (fail-closed) on missing file, empty caps, or unknown/forbidden capability.
set -eu

if [ "$#" -lt 1 ]; then
  echo "usage: $0 <manifest.json> [output.h] [--profile manifest|pure-kv]" >&2
  exit 2
fi

MANIFEST=""
OUT=""
PROFILE="manifest"
ALLOW_STACK=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --allow-stack-seccomp)
      ALLOW_STACK=1
      shift
      ;;
    --profile)
      shift
      [ "$#" -gt 0 ] || { echo "GS_CAP_BPF_GEN=FAIL reason=missing_profile_value" >&2; exit 2; }
      PROFILE="$1"
      shift
      ;;
    --help|-h)
      echo "usage: $0 <manifest.json> [output.h] [--profile manifest|pure-kv]"
      exit 0
      ;;
    *)
      if [ -z "$MANIFEST" ]; then
        MANIFEST="$1"
      elif [ -z "$OUT" ]; then
        OUT="$1"
      else
        echo "GS_CAP_BPF_GEN=FAIL reason=unexpected_arg arg=$1" >&2
        exit 2
      fi
      shift
      ;;
  esac
done

case "$PROFILE" in
  manifest|pure-kv) ;;
  *) echo "GS_CAP_BPF_GEN=FAIL reason=invalid_profile profile=$PROFILE" >&2; exit 2 ;;
esac

if [ ! -f "$MANIFEST" ]; then
  echo "GS_CAP_BPF_GEN=FAIL reason=missing_manifest path=$MANIFEST" >&2
  exit 1
fi

_in_caps=0
CAP_LIST=""
while IFS= read -r _line || [ -n "$_line" ]; do
  if [ "$_in_caps" -eq 0 ]; then
    case "$_line" in
      *'"caps"'*:*) _in_caps=1 ;;
      *) continue ;;
    esac
  fi
  _rest="$_line"
  while :; do
    case "$_rest" in
      *'"'*'"'*)
        _after="${_rest#*\"}"
        _tok="${_after%%\"*}"
        _rest="${_after#*\"}"
        if [ "$_tok" != "caps" ] && [ -n "$_tok" ]; then
          if [ -n "$CAP_LIST" ]; then
            CAP_LIST="${CAP_LIST}
${_tok}"
          else
            CAP_LIST="$_tok"
          fi
        fi
        ;;
      *) break ;;
    esac
  done
  case "$_line" in
    *']'*) break ;;
  esac
done < "$MANIFEST"

if [ -z "$CAP_LIST" ]; then
  echo "GS_CAP_BPF_GEN=FAIL reason=empty_or_missing_caps manifest=$MANIFEST" >&2
  exit 1
fi

CAP_MASK=0
for _cap in $CAP_LIST; do
  case "$_cap" in
    cap:pure) ;;
    cap:event-loop) CAP_MASK=$(( CAP_MASK | 1 )) ;;
    cap:net-tcp)    CAP_MASK=$(( CAP_MASK | 2 )) ;;
    cap:net-unix)   CAP_MASK=$(( CAP_MASK | 4 )) ;;
    cap:mmap-kv)    CAP_MASK=$(( CAP_MASK | 8 )) ;;
    cap:http1)      CAP_MASK=$(( CAP_MASK | 16 )) ;;
    *)
      echo "GS_CAP_BPF_GEN=FAIL reason=forbidden_or_unknown_cap cap=$_cap manifest=$MANIFEST" >&2
      exit 1
      ;;
  esac
done

# Emit deterministic allowlist of Linux x86_64 syscalls (sorted ascending, unique).
# Hard-denied across ALL profiles: execve(59), execveat(322), ptrace(101),
# bpf(321), mount(165), kexec_load(246), io_uring_setup(425).
# W^X invariant: mmap(9) is ALWAYS guarded by (args[2] & PROT_EXEC) == 0.
RAW_NRS="0 1 12 60 231"
HAS_EVENT=0
HAS_TCP=0
HAS_UNIX=0
HAS_KV=0

if [ "$PROFILE" = "pure-kv" ]; then
  # Strict self-contained runtime profile derived from manifest:
  # keeps epoll_create1(291), close(3), munmap(11), and non-exec mmap(9),
  # while denying execve, ptrace, socket, openat, and mmap(PROT_EXEC) with -EPERM.
  RAW_NRS="$RAW_NRS 3 11 291"
  if [ "$ALLOW_STACK" -eq 1 ]; then
    RAW_NRS="$RAW_NRS 157 317"
  fi
else
  if [ $(( CAP_MASK & 1 )) -ne 0 ] || [ $(( CAP_MASK & 16 )) -ne 0 ]; then
    HAS_EVENT=1
    RAW_NRS="$RAW_NRS 3 228 232 233 281 291"
  fi
  if [ $(( CAP_MASK & 2 )) -ne 0 ]; then
    HAS_TCP=1
    RAW_NRS="$RAW_NRS 3 42 44 45 48 49 50 51 52 54 288"
  fi
  if [ $(( CAP_MASK & 4 )) -ne 0 ]; then
    HAS_UNIX=1
    RAW_NRS="$RAW_NRS 3 42 44 45 48 49 50 263 288"
  fi
  if [ $(( CAP_MASK & 8 )) -ne 0 ]; then
    HAS_KV=1
    RAW_NRS="$RAW_NRS 3 5 11 17 18 26 74 75 77 257 316"
  fi
fi

# Sort & deduplicate syscall numbers deterministically, drop any hard-denied nr.
ALLOW_NRS="$(for _raw_nr in $RAW_NRS; do
  case "$_raw_nr" in
    ''|*[!0-9]*) continue ;;
    59|322|101|321|165|246|425|9|41) continue ;;
    *) printf '%d\n' "$_raw_nr" ;;
  esac
done | sort -nu)"

ALLOW_COUNT=0; while IFS= read -r _al || [ -n "$_al" ]; do case "$_al" in [0-9]*) ALLOW_COUNT=$((ALLOW_COUNT+1)) ;; esac; done <<EOF_ALW
$ALLOW_NRS
EOF_ALW

# Socket policy:
# - In pure-kv profile: socket(41) is omitted -> returns -EPERM for all domains.
# - In manifest profile: socket(41) is allowed only for declared domains:
#     cap:net-tcp  -> AF_INET(2), AF_INET6(10)
#     cap:net-unix -> AF_UNIX(1)
SOCK_DOMAINS=""
if [ "$PROFILE" = "manifest" ]; then
  [ "$HAS_UNIX" -eq 1 ] && SOCK_DOMAINS="$SOCK_DOMAINS 1"
  if [ "$HAS_TCP" -eq 1 ]; then
    SOCK_DOMAINS="$SOCK_DOMAINS 2 10"
  fi
fi
SOCK_DOM_COUNT=0
for _d in $SOCK_DOMAINS; do
  SOCK_DOM_COUNT=$(( SOCK_DOM_COUNT + 1 ))
done

# Instruction layout:
#   [0]      LD W ABS 4 (arch)
#   [1]      JEQ AUDIT_ARCH_X86_64 -> +1 (nr load), else +0 (deny)
#   [2]      RET SECCOMP_RET_ERRNO_EPERM
#   [3]      LD W ABS 0 (syscall nr)
#   [4 .. 4+ALLOW_COUNT-1]   JEQ <nr> -> jump to ALLOW
#   [+SOCK]  if SOCK_DOM_COUNT > 0:
#              JEQ 41 -> +1 (domain check), else skip to mmap check
#              LD W ABS 16 (args[0] = domain)
#              for each allowed domain: JEQ <dom> -> jump to ALLOW
#              RET EPERM
#   [+MMAP]  JEQ 9 -> +1 (prot check), else +0 (deny)
#   [+1]     RET EPERM
#   [+2]     LD W ABS 32 (args[2] = prot)
#   [+3]     JSET PROT_EXEC -> +1 (deny), else +0 (ALLOW)
#   [+4]     RET ALLOW
#   [+5]     RET EPERM

SOCK_BLOCK=0
if [ "$SOCK_DOM_COUNT" -gt 0 ]; then
  SOCK_BLOCK=$(( 2 + SOCK_DOM_COUNT + 1 ))
fi
TOTAL_INSNS=$(( 4 + ALLOW_COUNT + SOCK_BLOCK + 6 ))
ALLOW_IDX=$(( TOTAL_INSNS - 2 ))
DENY_IDX=$(( TOTAL_INSNS - 1 ))
TOTAL_BYTES=$(( TOTAL_INSNS * 8 ))

generate_header() {
  cat << HDR
/* AUTO-GENERATED BY scripts/gs-cap-bpf-gen.sh — DO NOT EDIT.
 * profile:     $PROFILE
 * cap_mask:    $CAP_MASK
 * insns:       $TOTAL_INSNS
 * bpf_bytes:   $TOTAL_BYTES
 * zero_libc:   1
 * hard_denied: execve(59),execveat(322),ptrace(101),bpf(321),mount(165),kexec_load(246),io_uring_setup(425),mmap(PROT_EXEC)
 */
#ifndef GS_CAP_BPF_GEN_H
#define GS_CAP_BPF_GEN_H

HDR
  printf "#define GS_CAP_BPF_PROFILE_MASK   %sU\n" "$CAP_MASK"
  printf "#define GS_CAP_BPF_INSNS          %sU\n" "$TOTAL_INSNS"
  printf "#define GS_CAP_BPF_BYTES          %sU\n" "$TOTAL_BYTES"
  printf "#define GS_CAP_BPF_ALLOW_SOCK     %sU\n" "$SOCK_DOM_COUNT"
  cat << HDR

#define GS_BPF_LD                 0x00
#define GS_BPF_JMP                0x05
#define GS_BPF_RET                0x06
#define GS_BPF_W                  0x00
#define GS_BPF_ABS                0x20
#define GS_BPF_JEQ                0x10
#define GS_BPF_JSET               0x40
#define GS_BPF_K                  0x00

#define GS_AUDIT_ARCH_X86_64      0xc000003eU
#define GS_SECCOMP_RET_ALLOW      0x7fff0000U
#define GS_SECCOMP_RET_EPERM      0x00050001U
#define GS_SECCOMP_SET_MODE_FILTER 1
#define GS_PR_SET_NO_NEW_PRIVS    38
#define GS_PROT_EXEC              4U
#define GS_SYS_prctl              157
#define GS_SYS_seccomp            317

struct gs_sock_filter {
  unsigned short code;
  unsigned char jt;
  unsigned char jf;
  unsigned int k;
};

struct gs_sock_fprog {
  unsigned short len;
  unsigned char pad[6];
  const struct gs_sock_filter *filter;
};

static const struct gs_sock_filter gs_cap_bpf_filter[$TOTAL_INSNS] = {
  /*   0 */ { GS_BPF_LD | GS_BPF_W | GS_BPF_ABS, 0, 0, 4U },
  /*   1 */ { GS_BPF_JMP | GS_BPF_JEQ | GS_BPF_K, 1, 0, GS_AUDIT_ARCH_X86_64 },
  /*   2 */ { GS_BPF_RET | GS_BPF_K, 0, 0, GS_SECCOMP_RET_EPERM },
  /*   3 */ { GS_BPF_LD | GS_BPF_W | GS_BPF_ABS, 0, 0, 0U },
HDR

  idx=4
  for nr in $ALLOW_NRS; do
    jt=$(( ALLOW_IDX - idx - 1 ))
    printf '  /* %3d */ { GS_BPF_JMP | GS_BPF_JEQ | GS_BPF_K, %d, 0, %dU },\n' "$idx" "$jt" "$nr"
    idx=$(( idx + 1 ))
  done

  if [ "$SOCK_DOM_COUNT" -gt 0 ]; then
    # JEQ 41 -> jt=0 falls into next instruction? No: jf skips over the socket block.
    skip=$(( SOCK_DOM_COUNT + 2 ))
    printf '  /* %3d */ { GS_BPF_JMP | GS_BPF_JEQ | GS_BPF_K, 0, %d, 41U },\n' "$idx" "$skip"
    idx=$(( idx + 1 ))
    printf '  /* %3d */ { GS_BPF_LD | GS_BPF_W | GS_BPF_ABS, 0, 0, 16U },\n' "$idx"
    idx=$(( idx + 1 ))
    for dom in $SOCK_DOMAINS; do
      jt=$(( ALLOW_IDX - idx - 1 ))
      printf '  /* %3d */ { GS_BPF_JMP | GS_BPF_JEQ | GS_BPF_K, %d, 0, %dU },\n' "$idx" "$jt" "$dom"
      idx=$(( idx + 1 ))
    done
    printf '  /* %3d */ { GS_BPF_RET | GS_BPF_K, 0, 0, GS_SECCOMP_RET_EPERM },\n' "$idx"
    idx=$(( idx + 1 ))
  fi

  # mmap(9) W^X check
  printf '  /* %3d */ { GS_BPF_JMP | GS_BPF_JEQ | GS_BPF_K, 1, 0, 9U },\n' "$idx"
  idx=$(( idx + 1 ))
  printf '  /* %3d */ { GS_BPF_RET | GS_BPF_K, 0, 0, GS_SECCOMP_RET_EPERM },\n' "$idx"
  idx=$(( idx + 1 ))
  printf '  /* %3d */ { GS_BPF_LD | GS_BPF_W | GS_BPF_ABS, 0, 0, 32U },\n' "$idx"
  idx=$(( idx + 1 ))
  printf '  /* %3d */ { GS_BPF_JMP | GS_BPF_JSET | GS_BPF_K, 1, 0, GS_PROT_EXEC },\n' "$idx"
  idx=$(( idx + 1 ))
  printf '  /* %3d */ { GS_BPF_RET | GS_BPF_K, 0, 0, GS_SECCOMP_RET_ALLOW },\n' "$idx"
  idx=$(( idx + 1 ))
  printf '  /* %3d */ { GS_BPF_RET | GS_BPF_K, 0, 0, GS_SECCOMP_RET_EPERM }\n' "$idx"

  cat << 'FTR'
};

static inline long gs_cap_sys3(long n, long a, long b, long c) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
  return r;
}

static inline long gs_cap_sys5(long n, long a, long b, long c, long d, long e) {
  long r;
  register long r10 __asm__("r10") = d;
  register long r8  __asm__("r8")  = e;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c), "r"(r10), "r"(r8) : "rcx", "r11", "memory");
  return r;
}

static inline int gs_cap_install_seccomp_bpf(void) {
  struct gs_sock_fprog prog;
  prog.len = (unsigned short)GS_CAP_BPF_INSNS;
  prog.pad[0] = prog.pad[1] = prog.pad[2] = prog.pad[3] = prog.pad[4] = prog.pad[5] = 0;
  prog.filter = gs_cap_bpf_filter;
  if (gs_cap_sys5(GS_SYS_prctl, GS_PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) != 0) return -1;
  if (gs_cap_sys3(GS_SYS_seccomp, GS_SECCOMP_SET_MODE_FILTER, 0, (long)&prog) != 0) return -1;
  return 0;
}

#endif
FTR
}

if [ -n "$OUT" ]; then
  generate_header > "$OUT"
else
  generate_header
fi
