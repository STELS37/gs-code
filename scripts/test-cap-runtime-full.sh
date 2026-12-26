#!/bin/sh
# Pure-POSIX full-closure smoke test for Shift #5:
# Capability-Based Zero-Libc I/O Runtime (tools/gs-cap-runtime/).
# Verifies:
#   1. zero_libc=1 (no DT_NEEDED) and det=1 deterministic rebuild of gs_cap_token_kernel.elf
#   2. SHA256SUMS integrity verification
#   3. Declarative manifest schema verify via `scripts/gs cap verify`
#   4. Compile-time static effect checking (`check-effect`): PASS + DENY on undeclared cap
#   5. Scoped token minting & verification: allow declared, deny undeclared,
#      deny privilege escalation, deny expired TTL, deny tampered token, deny hard-denied/W^X
#   6. zero_node=1 (no node/python/perl/ruby in gs-cap.sh)
# Emits: GS_CAP_RUNTIME_FULL=PASS ...
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
TOOL_DIR="$REPO_ROOT/tools/gs-cap-runtime"
KERNEL_SRC="$TOOL_DIR/cap_token_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_cap_token_kernel.elf"
SCHEMA="$TOOL_DIR/cap-manifest.schema.json"
CLI="$TOOL_DIR/gs-cap.sh"
COMPILER="$REPO_ROOT/scripts/gs-selfhost-compile.sh"
GS="$REPO_ROOT/scripts/gs"
MANIFEST="$REPO_ROOT/examples/cap-io-service/manifest.json"
TMPD="$(mktemp -d "${TMPDIR:-/tmp}/gs-cap-full-smoke.XXXXXX")"
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM

for f in "$KERNEL_SRC" "$KERNEL_ELF" "$SCHEMA" "$CLI" "$MANIFEST"; do
  [ -f "$f" ] || { echo "GS_CAP_RUNTIME_FULL=FAIL missing=$f" >&2; exit 1; }
done
[ -x "$KERNEL_ELF" ] && [ -x "$CLI" ] || { echo "GS_CAP_RUNTIME_FULL=FAIL not_executable" >&2; exit 1; }

# 1. Zero-libc check via pure-GS oracle
OPS_ORACLE="$REPO_ROOT/examples/zero-libc/ops_policy_oracle_gs.elf"
[ -x "$OPS_ORACLE" ] || { echo "GS_CAP_RUNTIME_FULL=FAIL reason=missing_oracle" >&2; exit 1; }
_p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}
_i="$(readelf -lW "$KERNEL_ELF" 2>/dev/null | grep -c 'INTERP' || true)"
_d="$(readelf -SW "$KERNEL_ELF" 2>/dev/null | grep -c 'DYNAMIC' || true)"
_n="$(readelf -dW "$KERNEL_ELF" 2>/dev/null | grep -c 'NEEDED' || true)"
_res="$( { _p32 64; _p32 0; _p32 5; _p32 "$_i"; _p32 "$_d"; _p32 "$_n"; dd if=/dev/zero bs=240 count=1 2>/dev/null; } | env -i PATH="" "$OPS_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
set -- $_res
if [ "${1:-2}" != "0" ] || [ "${2:-0}" != "1" ]; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=not_zero_libc INTERP=$_i DYN=$_d NEEDED=$_n" >&2
  exit 1
fi

# 2. Deterministic rebuild check
REBUILT="$TMPD/kernel_rebuild.elf"
sh "$COMPILER" "$KERNEL_SRC" "$REBUILT" --ordinal -1 --regions 0 --scalars 5 --scalar-result >/dev/null
h1="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$KERNEL_ELF")"
h2="$("$REPO_ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$REPO_ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$REBUILT")"
[ "$h1" = "$h2" ] || { echo "GS_CAP_RUNTIME_FULL=FAIL reason=nondeterministic h1=$h1 h2=$h2" >&2; exit 1; }
ELF_BYTES="$("$REPO_ROOT/scripts/pure-gs/gs_fsize.elf" "$KERNEL_ELF")"

# 3. SHA256SUMS verification (zero-libc ABI v2 verifier)
"$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sums "$TOOL_DIR" >/dev/null

# 4. Zero-node check on CLI
_fhit=0; _t=$(printf '\t'); while IFS= read -r _fl || [ -n "$_fl" ]; do _ft="${_fl#${_fl%%[![:space:]]*}}"; case "$_ft" in \#*) continue ;; esac; set -f; _oifs="$IFS"; IFS=$(printf ' \t;|()&`"'); for _fw in $_fl; do case "$_fw" in node|python|python3|perl|ruby) _fhit=1; break ;; esac; done; IFS="$_oifs"; set +f; [ "$_fhit" -eq 1 ] && break; done < "$CLI"
if [ "$_fhit" -eq 1 ]; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=disallowed_runtime_in_cli" >&2
  exit 1
fi

# 5. Schema + hard-deny verify via scripts/gs cap verify
V_OUT="$(sh "$GS" cap verify "$MANIFEST")"
case "$V_OUT" in
  *"GS_CAP_VERIFY=PASS"*"hard_deny=8/8"*) ;;
  *) echo "GS_CAP_RUNTIME_FULL=FAIL verify_out=$V_OUT" >&2; exit 1 ;;
esac

# 6. Compile-time static effect checking (positive + negative)
cat > "$TMPD/pure_ok.gs" << 'GS'
fn ok_pure(x:int) -> int = x + 1;
GS
cat > "$TMPD/net_bad.gs" << 'GS'
import std/http1
fn need_http(x:int) -> int = x + 1;
GS
cat > "$TMPD/pure_manifest.json" << 'JSON'
{
  "name": "pure-smoke",
  "version": "v1",
  "entry": "pure_ok.gs",
  "caps": ["cap:pure"]
}
JSON
sh "$GS" cap check-effect "$TMPD/pure_ok.gs" --manifest "$TMPD/pure_manifest.json" >/dev/null
if sh "$GS" cap check-effect "$TMPD/net_bad.gs" --manifest "$TMPD/pure_manifest.json" >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=effect_check_should_deny_http1" >&2
  exit 1
fi
sh "$GS" cap check-effect "$TMPD/net_bad.gs" --manifest "$MANIFEST" >/dev/null

# 7. Scoped token minting & enforcement matrix (10 checks)
TOK="$TMPD/tok.tsv"
sh "$GS" cap mint-token "$MANIFEST" --caps 2 --ttl 120 --out "$TOK" >/dev/null

# ALLOW: AF_INET socket(41, 2) under net-tcp token (cap_mask=2)
sh "$GS" cap verify-token "$TOK" 41 2 >/dev/null
# ALLOW: read(0) under pure baseline
sh "$GS" cap verify-token "$TOK" 0 0 >/dev/null
# DENY: AF_UNIX socket(41, 1) under net-tcp-only token
if sh "$GS" cap verify-token "$TOK" 41 1 >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=token_allowed_af_unix" >&2; exit 1
fi
# DENY: openat(257) without cap:mmap-kv
if sh "$GS" cap verify-token "$TOK" 257 0 >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=token_allowed_openat" >&2; exit 1
fi
# DENY: execve(59) hard-denied
if sh "$GS" cap verify-token "$TOK" 59 0 >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=token_allowed_execve" >&2; exit 1
fi
# DENY: mmap(9, PROT_EXEC=7) W^X invariant
if sh "$GS" cap verify-token "$TOK" 9 7 >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=token_allowed_prot_exec" >&2; exit 1
fi
# DENY: privilege escalation at mint time (request cap:mmap-kv=8 from pure manifest scope=0)
if sh "$GS" cap mint-token "$TMPD/pure_manifest.json" --caps 8 --ttl 60 --out "$TMPD/bad.tsv" >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=mint_allowed_escalation" >&2; exit 1
fi
# DENY: expired TTL (ttl=0)
if sh "$GS" cap mint-token "$MANIFEST" --caps 2 --ttl 0 --out "$TMPD/exp.tsv" >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=mint_allowed_expired" >&2; exit 1
fi
# DENY: tampered token SHA-256
cp "$TOK" "$TMPD/tampered.tsv"
{ while IFS= read -r _l || [ -n "$_l" ]; do if [ "$_l" = "$(printf 'cap_mask\t2')" ]; then printf 'cap_mask\t8\n'; else printf '%s\n' "$_l"; fi; done; } < "$TMPD/tampered.tsv" > "$TMPD/tampered.tsv.tmp" && mv "$TMPD/tampered.tsv.tmp" "$TMPD/tampered.tsv"
if sh "$GS" cap verify-token "$TMPD/tampered.tsv" 257 0 >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=token_allowed_tampered" >&2; exit 1
fi
# DENY: unknown cap in manifest
cat > "$TMPD/bad_manifest.json" << 'JSON'
{
  "name": "bad",
  "version": "v1",
  "entry": "x.gs",
  "caps": ["cap:root-exec"]
}
JSON
if sh "$GS" cap verify "$TMPD/bad_manifest.json" >/dev/null 2>&1; then
  echo "GS_CAP_RUNTIME_FULL=FAIL reason=verify_allowed_unknown_cap" >&2; exit 1
fi

echo "GS_CAP_RUNTIME_FULL=PASS zero_libc=1 det=1 elf_bytes=$ELF_BYTES schema=1 effect_check=PASS token_matrix=10/10 zero_node=1"
