#!/bin/sh
# Universal Thin Pure-GS Service Scaffolder & Deterministic Builder (zero Node/Python/libc)
# Usage: sh scripts/gs-new-service.sh <service-name> [target-parent-dir]
# Builds a thin domain handler composing src/stdlib/service-kit.gs via --dep
# instead of creating a duplicate monolithic kernel under apps/pure-gs/.
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: sh scripts/gs-new-service.sh <service-name> [target-parent-dir]" >&2
  exit 2
fi

SVC_NAME="$1"
PARENT_DIR="${2:-/tmp/gs-services}"
ROOT="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)/.." && pwd)"
SVC_DIR="$PARENT_DIR/$SVC_NAME"
BIN_DIR="$SVC_DIR/bin"
SRC_FILE="$SVC_DIR/service.gs"
OUT_ELF="$BIN_DIR/${SVC_NAME}.elf"
DET_ELF="$BIN_DIR/${SVC_NAME}.det.elf"

case "$SVC_NAME" in
  *[!a-z0-9_-]*|"")
    echo "ERR: service-name must match [a-z0-9_-]+" >&2
    exit 2
    ;;
esac

case "$SVC_DIR" in
  "$ROOT/apps/pure-gs"*)
    echo "ERR: Do NOT scaffold new services under apps/pure-gs/. Compose src/stdlib/service-kit.gs + selfhost-pure-gs/subsystems/ instead." >&2
    exit 2
    ;;
esac

mkdir -p "$BIN_DIR"

if [ ! -f "$SRC_FILE" ]; then
  cat > "$SRC_FILE" << 'EOF'
// Thin Pure-GS Service Handler (imports std/service-kit via scripts/gs build)
// Modes:
//   0: HTTP ingress gate (a=method, b=path, c=ctype, d=content_len) -> packed status
//   1: Retry delay policy (a=attempt, b=retry_after_sec, c=min_sec, d=max_sec) -> delay_sec
//   2: Overlay failover route (a=primary_ok, b=fallback_ok, c=host_key_pinned, d=0) -> route_code
//   3: Payload chunk count (a=total_len, b=chunk_size, c=0, d=0) -> chunks
import std/service-kit

fn service_entry(mode:int, a:int, b:int, c:int, d:int)->int =
  mode == 0 ? sk_pack_result(1, sk_http_gate(a, b, c, d, 65536), d) :
  mode == 1 ? sk_retry_delay_sec(a, b, c > 0 ? c : 3, d > 0 ? d : 900) :
  mode == 2 ? sk_overlay_route(a, b, c) :
  mode == 3 ? sk_chunk_count(a, b > 0 ? b : 3400) :
  sk_pack_result(0, 400, 0);
EOF
fi

sh "$ROOT/scripts/gs" build \
  "$SRC_FILE" "$OUT_ELF" \
  --regions 0 --scalars 5 >/dev/null

sh "$ROOT/scripts/gs" build \
  "$SRC_FILE" "$DET_ELF" \
  --regions 0 --scalars 5 >/dev/null

chmod 755 "$OUT_ELF"
if ! cmp -s "$OUT_ELF" "$DET_ELF"; then
  rm -f "$DET_ELF"
  echo "ERR: non-deterministic build for $SVC_NAME" >&2
  exit 1
fi
rm -f "$DET_ELF"

"$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" --check-elf64 "$OUT_ELF" >/dev/null
SHA=$("$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" --sha256 "$OUT_ELF")
SHA="${SHA%% *}"
BYTES=$("$ROOT/scripts/pure-gs/gs_fsize.elf" "$OUT_ELF")
printf '%s  bin/%s.elf\n' "$SHA" "$SVC_NAME" > "$SVC_DIR/SHA256SUMS"
echo "GS_NEW_SERVICE=PASS name=$SVC_NAME bytes=${BYTES}B det=1 zero_libc=1 sha256=$SHA out=$OUT_ELF"
