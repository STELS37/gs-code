#!/bin/sh
# Pure-POSIX Capability-Based Zero-Libc I/O Runtime CLI (Shift #5).
# Backed by zero-libc ELF64 kernel: tools/gs-cap-runtime/gs_cap_token_kernel.elf.
# (0 Node, 0 Python, 0 perl, 0 ruby, 0 libc runtime)
#
# Subcommands:
#   verify <manifest.json>
#   check-effect <file.gs> --manifest <manifest.json>
#   mint-token <manifest.json> [--caps <mask>] [--ttl <seconds>] [--out <token.tsv>]
#   verify-token <token.tsv> <syscall_nr> [arg_flags]
set -eu

TOOL_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$TOOL_DIR/../.." && pwd)"
KERNEL_ELF="$TOOL_DIR/gs_cap_token_kernel.elf"
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
PACK="$BIN_DIR/gs_pack_le.elf"
OD="$BIN_DIR/gs_od_read.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"

usage() {
  cat << 'USAGE'
Usage:
  gs-cap.sh verify <manifest.json>
  gs-cap.sh check-effect <file.gs> --manifest <manifest.json>
  gs-cap.sh mint-token <manifest.json> [--caps <mask>] [--ttl <seconds>] [--out <token.tsv>]
  gs-cap.sh verify-token <token.tsv> <syscall_nr> [arg_flags]
USAGE
}

sha256_file() {
  if [ -x "$GS_SHA256" ] && [ -x "$ENV_EXEC" ]; then
    "$ENV_EXEC" "$GS_SHA256" "$1" | cut -d' ' -f1
  else
    sha256sum "$1" | cut -d' ' -f1
  fi
}

sha256_stdin() {
  if [ -x "$GS_SHA256" ] && [ -x "$ENV_EXEC" ]; then
    "$ENV_EXEC" "$GS_SHA256" | cut -d' ' -f1
  else
    sha256sum | cut -d' ' -f1
  fi
}

parse_manifest_caps() {
  _mf="$1"
  [ -f "$_mf" ] || { echo "GS_CAP=FAIL reason=missing_manifest path=$_mf" >&2; return 1; }
  _in=0
  _raw=""
  while IFS= read -r _line || [ -n "$_line" ]; do
    case "$_line" in
      *'"caps"'*':'*) _in=1 ;;
    esac
    if [ "$_in" -eq 1 ]; then
      _raw="${_raw} ${_line}"
      case "$_line" in
        *']'*) break ;;
      esac
    fi
  done < "$_mf"
  _caps="$(printf '%s\n' "$_raw" | tr ',' '\n' | sed -n 's/.*"\(cap:[a-z0-9-]*\)".*/\1/p')"
  if [ -z "$_caps" ]; then
    echo "GS_CAP=FAIL reason=empty_or_missing_caps manifest=$_mf" >&2
    return 1
  fi
  CAP_MASK=0
  CAP_CSV=""
  for _c in $_caps; do
    case "$_c" in
      cap:pure) ;;
      cap:event-loop) CAP_MASK=$(( CAP_MASK | 1 )) ;;
      cap:net-tcp)    CAP_MASK=$(( CAP_MASK | 2 )) ;;
      cap:net-unix)   CAP_MASK=$(( CAP_MASK | 4 )) ;;
      cap:mmap-kv)    CAP_MASK=$(( CAP_MASK | 8 )) ;;
      cap:http1)      CAP_MASK=$(( CAP_MASK | 16 )) ;;
      *)
        echo "GS_CAP=FAIL reason=forbidden_or_unknown_cap cap=$_c manifest=$_mf" >&2
        return 1
        ;;
    esac
    if [ -z "$CAP_CSV" ]; then
      CAP_CSV="$_c"
    else
      CAP_CSV="${CAP_CSV},${_c}"
    fi
  done
  return 0
}

check_manifest_schema() {
  _mf="$1"
  for _field in '"name"' '"version"' '"entry"' '"caps"'; do
    grep -q "$_field" "$_mf" || {
      echo "GS_CAP=FAIL reason=schema_missing_field field=$_field manifest=$_mf" >&2
      return 1
    }
  done
  parse_manifest_caps "$_mf"
}

run_kernel() {
  _cm="$1"
  _sm="$2"
  _ttl="$3"
  _nr="$4"
  _fl="$5"
  [ -x "$KERNEL_ELF" ] || { echo "GS_CAP=FAIL reason=missing_kernel path=$KERNEL_ELF" >&2; exit 1; }
  {
    "$PACK" u64 "$_cm"
    "$PACK" u64 "$_sm"
    "$PACK" u64 "$_ttl"
    "$PACK" u64 "$_nr"
    "$PACK" u64 "$_fl"
  } | "$ENV_EXEC" "$KERNEL_ELF" | "$OD" i64 | cut -d' ' -f1
}

cmd_verify() {
  [ "$#" -ge 1 ] || { usage >&2; exit 2; }
  _mf="$1"
  check_manifest_schema "$_mf"
  for _pair in "59:0" "322:0" "101:0" "321:0" "165:0" "246:0" "425:0" "9:7"; do
    _nr="${_pair%%:*}"
    _fl="${_pair##*:}"
    _allow="$(run_kernel "$CAP_MASK" "$CAP_MASK" 60 "$_nr" "$_fl")"
    if [ "$_allow" != "0" ]; then
      echo "GS_CAP_VERIFY=FAIL reason=hard_deny_violation mask=$CAP_MASK nr=$_nr flags=$_fl" >&2
      exit 1
    fi
  done
  _msha="$(sha256_file "$_mf" | cut -c1-12)"
  echo "GS_CAP_VERIFY=PASS mask=$CAP_MASK caps=$CAP_CSV manifest_sha=$_msha hard_deny=8/8 zero_libc=1"
}

cmd_check_effect() {
  [ "$#" -ge 3 ] || { usage >&2; exit 2; }
  _src="$1"
  shift
  _mf=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --manifest) _mf="${2:-}"; shift 2 ;;
      *) echo "GS_CAP_EFFECT=FAIL unknown_arg=$1" >&2; exit 2 ;;
    esac
  done
  [ -f "$_src" ] || { echo "GS_CAP_EFFECT=FAIL missing_source=$_src" >&2; exit 1; }
  check_manifest_schema "$_mf"
  _req=0
  # Static effect scan over imports & capability-guarded symbols
  if grep -qE '^[[:space:]]*import[[:space:]]+std/http1([[:space:]]|$)' "$_src"; then
    _req=$(( _req | 16 ))
  fi
  if grep -qE '^[[:space:]]*import[[:space:]]+std/storage([[:space:]]|$)|mmap_kv' "$_src"; then
    _req=$(( _req | 8 ))
  fi
  if grep -qE 'epoll_create|epoll_wait|epoll_ctl' "$_src"; then
    _req=$(( _req | 1 ))
  fi
  if grep -qE 'AF_INET|tcp_listen|tcp_connect' "$_src"; then
    _req=$(( _req | 2 ))
  fi
  if grep -qE 'AF_UNIX|unix_listen|unix_connect' "$_src"; then
    _req=$(( _req | 4 ))
  fi
  _ops_oracle="$ROOT_DIR/examples/zero-libc/ops_policy_oracle_gs.elf"
  [ -x "$_ops_oracle" ] || { echo "GS_CAP_EFFECT=FAIL missing_oracle=$_ops_oracle" >&2; exit 1; }
  _p32() {
    _v="$1"
    printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
  }
  _res="$( { _p32 64; _p32 0; _p32 3; _p32 "$CAP_MASK"; _p32 "$_req"; dd if=/dev/zero bs=244 count=1 2>/dev/null; } | env -i PATH="" "$_ops_oracle" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  _orc="${1:-2}"
  _omask="${2:-0}"
  if [ "$_orc" != "0" ]; then
    _missing=""
    [ $(( _omask & 16 )) -ne 0 ] && _missing="${_missing}cap:http1,"
    [ $(( _omask & 8 )) -ne 0 ] && _missing="${_missing}cap:mmap-kv,"
    [ $(( _omask & 1 )) -ne 0 ] && _missing="${_missing}cap:event-loop,"
    [ $(( _omask & 2 )) -ne 0 ] && _missing="${_missing}cap:net-tcp,"
    [ $(( _omask & 4 )) -ne 0 ] && _missing="${_missing}cap:net-unix,"
    _missing="${_missing%,}"
    echo "GS_CAP_EFFECT=DENY file=$_src required_mask=$_req granted_mask=$CAP_MASK missing=$_missing" >&2
    exit 1
  fi
  echo "GS_CAP_EFFECT=PASS file=$_src required_mask=$_req granted_mask=$CAP_MASK"
}

cmd_mint_token() {
  [ "$#" -ge 1 ] || { usage >&2; exit 2; }
  _mf="$1"
  shift
  check_manifest_schema "$_mf"
  _scope="$CAP_MASK"
  _req_mask="$CAP_MASK"
  _ttl=300
  _out=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --caps) _req_mask="${2:-}"; shift 2 ;;
      --ttl) _ttl="${2:-}"; shift 2 ;;
      --out) _out="${2:-}"; shift 2 ;;
      *) echo "GS_CAP_TOKEN=FAIL unknown_arg=$1" >&2; exit 2 ;;
    esac
  done
  case "$_req_mask:$_ttl" in
    *[!0-9:]*|:*) echo "GS_CAP_TOKEN=FAIL invalid_numeric_param" >&2; exit 2 ;;
  esac
  # Reject privilege escalation at mint time via zero-libc kernel
  _ok="$(run_kernel "$_req_mask" "$_scope" "$_ttl" 0 0)"
  if [ "$_ok" != "1" ]; then
    echo "GS_CAP_TOKEN=DENY reason=scope_escalation_or_expired cap_mask=$_req_mask scope_mask=$_scope ttl_s=$_ttl" >&2
    exit 1
  fi
  _msha="$(sha256_file "$_mf")"
  _tsha="$(printf 'gs-cap-tok-v1|%s|%s|%s|%s\n' "$_req_mask" "$_scope" "$_ttl" "$_msha" | sha256_stdin)"
  _emit() {
    printf 'version\tv1\n'
    printf 'cap_mask\t%s\n' "$_req_mask"
    printf 'scope_mask\t%s\n' "$_scope"
    printf 'ttl_s\t%s\n' "$_ttl"
    printf 'manifest_sha256\t%s\n' "$_msha"
    printf 'token_sha256\t%s\n' "$_tsha"
  }
  if [ -n "$_out" ]; then
    _emit > "$_out"
    echo "GS_CAP_TOKEN=MINTED out=$_out cap_mask=$_req_mask scope_mask=$_scope ttl_s=$_ttl token_sha=$(printf '%s' "$_tsha" | cut -c1-12)"
  else
    _emit
  fi
}

cmd_verify_token() {
  [ "$#" -ge 2 ] || { usage >&2; exit 2; }
  _tok="$1"
  _nr="$2"
  _fl="${3:-0}"
  [ -f "$_tok" ] || { echo "GS_CAP_TOKEN_CHECK=FAIL missing_token=$_tok" >&2; exit 1; }
  _cm="$(sed -n 's/^cap_mask	//p' "$_tok" | sed -n '1p')"
  _sm="$(sed -n 's/^scope_mask	//p' "$_tok" | sed -n '1p')"
  _ttl="$(sed -n 's/^ttl_s	//p' "$_tok" | sed -n '1p')"
  _msha="$(sed -n 's/^manifest_sha256	//p' "$_tok" | sed -n '1p')"
  _tsha="$(sed -n 's/^token_sha256	//p' "$_tok" | sed -n '1p')"
  _expect="$(printf 'gs-cap-tok-v1|%s|%s|%s|%s\n' "$_cm" "$_sm" "$_ttl" "$_msha" | sha256_stdin)"
  if [ "$_tsha" != "$_expect" ]; then
    echo "GS_CAP_TOKEN_CHECK=DENY reason=tampered_token_sha256" >&2
    exit 1
  fi
  _res="$(run_kernel "$_cm" "$_sm" "$_ttl" "$_nr" "$_fl")"
  if [ "$_res" = "1" ]; then
    echo "GS_CAP_TOKEN_CHECK=ALLOW cap_mask=$_cm scope_mask=$_sm ttl_s=$_ttl nr=$_nr flags=$_fl"
    exit 0
  fi
  echo "GS_CAP_TOKEN_CHECK=DENY cap_mask=$_cm scope_mask=$_sm ttl_s=$_ttl nr=$_nr flags=$_fl" >&2
  exit 1
}

if [ "$#" -lt 1 ]; then
  usage
  exit 0
fi
SUB="$1"
shift
case "$SUB" in
  verify) cmd_verify "$@" ;;
  check-effect) cmd_check_effect "$@" ;;
  mint-token) cmd_mint_token "$@" ;;
  verify-token) cmd_verify_token "$@" ;;
  help|-h|--help) usage ;;
  *) echo "GS_CAP=FAIL unknown_subcommand=$SUB" >&2; usage >&2; exit 2 ;;
esac
