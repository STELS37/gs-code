#!/bin/sh
# Pillar 5: Deterministic Zero-MD Semantic Card Exporter (`gs semantic-export`).
# Emits a machine-readable JSON semantic summary card (counts, enums, topologies,
# machines, laws, witnesses, and auto-coverage) without any external scripting runtime.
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

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

json_array_lines() {
  _first=1
  printf '['
  while IFS= read -r _item; do
    [ -n "$_item" ] || continue
    if [ "$_first" -eq 0 ]; then printf ','; fi
    _first=0
    printf '"%s"' "$_item"
  done
  printf ']'
}

export_one() {
  _f="$1"
  _aud=$(sh "$SCRIPT_DIR/gs-xray.sh" audit "$_f" 2>/dev/null || true)
  _sum=$(printf '%s\n' "$_aud" | tail -n 1)
  _topo=0; _enum=0; _mach=0; _laws=0; _wit=0; _fns=0; _ex=0; _acov=0; _viol=0
  for _t in $_sum; do
    case "$_t" in
      topologies=*) _topo=$(printf '%s' "$_t" | cut -d= -f2) ;;
      enums=*) _enum=$(printf '%s' "$_t" | cut -d= -f2) ;;
      machines=*) _mach=$(printf '%s' "$_t" | cut -d= -f2) ;;
      laws=*) _laws=$(printf '%s' "$_t" | cut -d= -f2) ;;
      witnesses=*) _wit=$(printf '%s' "$_t" | cut -d= -f2) ;;
      functions=*) _fns=$(printf '%s' "$_t" | cut -d= -f2) ;;
      node_annotated=*) _ex=$(printf '%s' "$_t" | cut -d= -f2) ;;
      auto_covered=*) _acov=$(printf '%s' "$_t" | cut -d= -f2 | cut -d/ -f1) ;;
      transitive_forbid_violations=*) _viol=$(printf '%s' "$_t" | cut -d= -f2) ;;
    esac
  done
  _enums_json=$(grep -E '^[[:space:]]*enum[[:space:]]+[A-Za-z_][A-Za-z0-9_]*' "$_f" | while IFS= read -r _l; do
    set -- $_l; printf '%s\n' "${2%\{}"
  done | LC_ALL=C sort | json_array_lines)
  _topos_json=$(grep -E '^[[:space:]]*topology[[:space:]]+[A-Za-z_][A-Za-z0-9_]*' "$_f" | while IFS= read -r _l; do
    set -- $_l; printf '%s\n' "${2%\{}"
  done | LC_ALL=C sort | json_array_lines)
  _machs_json=$(grep -E '^[[:space:]]*machine[[:space:]]+[A-Za-z_][A-Za-z0-9_]*' "$_f" | while IFS= read -r _l; do
    set -- $_l; printf '%s\n' "${2%\{}"
  done | LC_ALL=C sort | json_array_lines)
  _laws_json=$(grep -E '^[[:space:]]*law[[:space:]]+[A-Za-z_][A-Za-z0-9_]*' "$_f" | while IFS= read -r _l; do
    set -- $_l; printf '%s\n' "${2%\{}"
  done | LC_ALL=C sort | json_array_lines)
  _nodes_json=$(grep -E '^[[:space:]]*node[[:space:]]+[A-Za-z_][A-Za-z0-9_]*' "$_f" | while IFS= read -r _l; do
    set -- $_l; printf '%s\n' "${2%\;}"
  done | LC_ALL=C sort -u | json_array_lines)
  _pct=0
  if [ "$_fns" -gt 0 ]; then _pct=$((_acov * 100 / _fns)); fi
  printf '{"file":"%s","schema":"gs-semantic-card/v1","counts":{"topologies":%s,"enums":%s,"machines":%s,"laws":%s,"witnesses":%s,"functions":%s,"node_annotated":%s,"auto_covered":%s,"auto_cov_pct":%s,"transitive_forbid_violations":%s},"names":{"enums":%s,"topologies":%s,"nodes":%s,"machines":%s,"laws":%s}}' \
    "$_f" "$_topo" "$_enum" "$_mach" "$_laws" "$_wit" "$_fns" "$_ex" "$_acov" "$_pct" "$_viol" \
    "$_enums_json" "$_topos_json" "$_nodes_json" "$_machs_json" "$_laws_json"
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
