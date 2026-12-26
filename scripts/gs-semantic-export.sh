#!/bin/sh
# Pillar 5: Deterministic Zero-MD Semantic Card Exporter (`gs semantic-export`).
# Uses pure-GS zero-libc `gs_semantic_export_names.elf` + `gs_xray_audit.elf`
# (0 grep, 0 cut, 0 awk, 0 python, 0 node, 0 new .c).
#
# Usage:
#   scripts/gs-semantic-export.sh <file.gs>
#   scripts/gs-semantic-export.sh --dir <directory>
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <file.gs> | --dir <directory>" >&2
  exit 2
fi

DIR_MODE=0
if [ "$1" = "--dir" ]; then
  [ "$#" -ge 2 ] || { echo "GS_SEMANTIC_EXPORT_ERROR: --dir requires <directory>" >&2; exit 2; }
  DIR_MODE=1
  TARGET="$2"
  [ -d "$TARGET" ] || { echo "GS_SEMANTIC_EXPORT_ERROR: missing directory: $TARGET" >&2; exit 1; }
else
  TARGET="$1"
  [ -f "$TARGET" ] || { echo "GS_SEMANTIC_EXPORT_ERROR: missing file: $TARGET" >&2; exit 1; }
fi

SCRIPT_DIR=$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)
NAMES_ELF="$SCRIPT_DIR/pure-gs/gs_semantic_export_names.elf"
[ -x "$NAMES_ELF" ] || { echo "GS_SEMANTIC_EXPORT_ERROR: missing executable: $NAMES_ELF" >&2; exit 1; }

export_one() {
  _f="$1"
  _aud=$(sh "$SCRIPT_DIR/gs-xray.sh" audit "$_f" 2>/dev/null || true)
  _sum=""; while IFS= read -r _tl || [ -n "$_tl" ]; do _sum="$_tl"; done <<EOF_SUM
$_aud
EOF_SUM
  _topo=0; _enum=0; _mach=0; _laws=0; _wit=0; _fns=0; _ex=0; _acov=0; _viol=0
  for _t in $_sum; do
    case "$_t" in
      topologies=*) _topo="${_t#*=}" ;;
      enums=*) _enum="${_t#*=}" ;;
      machines=*) _mach="${_t#*=}" ;;
      laws=*) _laws="${_t#*=}" ;;
      witnesses=*) _wit="${_t#*=}" ;;
      functions=*) _fns="${_t#*=}" ;;
      node_annotated=*) _ex="${_t#*=}" ;;
      auto_covered=*)
        _tmp="${_t#*=}"
        _acov="${_tmp%%/*}"
        ;;
      transitive_forbid_violations=*) _viol="${_t#*=}" ;;
    esac
  done
  _names_json=$("$NAMES_ELF" "$_f")
  _pct=0
  if [ "$_fns" -gt 0 ]; then _pct=$((_acov * 100 / _fns)); fi
  printf '{"file":"%s","schema":"gs-semantic-card/v1","counts":{"topologies":%s,"enums":%s,"machines":%s,"laws":%s,"witnesses":%s,"functions":%s,"node_annotated":%s,"auto_covered":%s,"auto_cov_pct":%s,"transitive_forbid_violations":%s},%s}' \
    "$_f" "$_topo" "$_enum" "$_mach" "$_laws" "$_wit" "$_fns" "$_ex" "$_acov" "$_pct" "$_viol" \
    "$_names_json"
}

if [ "$DIR_MODE" -eq 0 ]; then
  export_one "$TARGET"
  printf '\n'
  exit 0
fi

printf '{"schema":"gs-semantic-fleet/v1","dir":"%s","modules":[' "$TARGET"
_first_m=1
_walk_gs() {
  _wg_dir="$1"; _wg_rem="$2"
  for _wg_e in "$_wg_dir"/*; do
    [ -e "$_wg_e" ] || continue
    if [ -f "$_wg_e" ] && [ "${_wg_e%.gs}" != "$_wg_e" ]; then
      printf '%s\n' "$_wg_e"
    elif [ -d "$_wg_e" ] && [ ! -L "$_wg_e" ] && [ "$_wg_rem" -gt 1 ]; then
      _walk_gs "$_wg_e" $((_wg_rem - 1))
    fi
  done
}
for _f in $(_walk_gs "$TARGET" 3 | LC_ALL=C sort); do
  if [ "$_first_m" -eq 0 ]; then printf ','; fi
  _first_m=0
  export_one "$_f"
done
printf ']}\n'
