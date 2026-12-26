#!/usr/bin/env bash
# scripts/gs-law-check.sh — Pillar 5 deterministic law, witness & topology verifier
# Backed by pure-GS zero-libc ELF64 scripts/pure-gs/gs_law_check.elf (no python3/awk/find/grep).
# Usage:
#   scripts/gs-law-check.sh <manifest.law|dir> [--json]
#   scripts/gs-law-check.sh --selftest [--json]
#
# Supported directives in *.law manifests:
#   enum <Name> { VarA = 0, VarB = 1, ... }
#   law <name>: when <cond>; must <cond>; forbid <cond>
#   witness <law_name> <k=v, k2=v2, ...> [-> pass|fail]
#   edge <From> -> <To>
#   topology <From> !-> <To>
#   forbid_edge <From> !-> <To>
#
# Exit codes: 0 = PASS, 1 = VIOLATION, 2 = USAGE/PARSE ERROR.
set -euo pipefail

SCRIPT_DIR="$(cd "$(_dp="${BASH_SOURCE[0]}"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
LAW_ELF="$SCRIPT_DIR/pure-gs/gs_law_check.elf"

if [ ! -x "$LAW_ELF" ]; then
  echo "ERROR: missing pure-GS verifier binary: $LAW_ELF" >&2
  exit 2
fi

JSON_MODE=0
SELFTEST=0
TARGET=""

for arg in "$@"; do
  case "$arg" in
    --json) JSON_MODE=1 ;;
    --selftest) SELFTEST=1 ;;
    -h|--help)
      echo "usage: scripts/gs-law-check.sh <manifest.law|dir> [--json] | --selftest [--json]"
      exit 0
      ;;
    *)
      if [ -z "$TARGET" ]; then
        TARGET="$arg"
      else
        echo "ERROR: unexpected argument: $arg" >&2
        exit 2
      fi
      ;;
  esac
done

emit_err() {
  local msg="$1"
  local jflag="$2"
  if [ "$jflag" -eq 1 ]; then
    printf '{"ok": false, "error": "%s"}\n' "$msg"
  else
    echo "$msg" >&2
  fi
  exit 2
}

collect_law_files() {
  local dir="$1"
  local entries=()
  local subdirs=()
  local e
  for e in "$dir"/*; do
    [ -e "$e" ] || continue
    if [ -d "$e" ]; then
      subdirs+=("$e")
    elif [ -f "$e" ]; then
      case "$e" in
        *.law) entries+=("$e") ;;
      esac
    fi
  done
  if [ "${#entries[@]}" -gt 0 ]; then
    for e in "${entries[@]}"; do
      LAW_FILES+=("$e")
    done
  fi
  if [ "${#subdirs[@]}" -gt 0 ]; then
    for e in "${subdirs[@]}"; do
      collect_law_files "$e"
    done
  fi
}

run_check() {
  local target="$1"
  local json_flag="$2"
  if [ -d "$target" ]; then
    LAW_FILES=()
    local prev_lc="${LC_ALL-}"
    LC_ALL=C collect_law_files "$target"
    if [ -n "$prev_lc" ]; then LC_ALL="$prev_lc"; fi
    if [ "${#LAW_FILES[@]}" -eq 0 ]; then
      emit_err "ERROR: no .law manifest files found" "$json_flag"
    fi
    "$LAW_ELF" "$json_flag" "${LAW_FILES[@]}"
  elif [ -f "$target" ]; then
    "$LAW_ELF" "$json_flag" "$target"
  else
    emit_err "ERROR: target not found: $target" "$json_flag"
  fi
}

if [ "$SELFTEST" -eq 1 ]; then
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT

  cat_ok="$tmp/ok.law"
  printf '%s\n' \
    'enum Region { RU = 0, EU = 1, US = 2 }' \
    'enum Transport { Direct = 0, Relay = 1, Bypass = 2 }' \
    'law ru_dpi_bypass: when r == Region::RU && dpi == true && loss >= 15; must t == Transport::Bypass' \
    'witness ru_dpi_bypass r=Region::RU, dpi=true, loss=20, t=Transport::Bypass -> pass' \
    'witness ru_dpi_bypass r=Region::RU, dpi=true, loss=20, t=Transport::Direct -> fail' \
    'edge Ingress -> Decision' \
    'edge Decision -> Transport' \
    'topology Ingress !-> Tunnel' > "$cat_ok"

  cat_bad_law="$tmp/bad_law.law"
  printf '%s\n' \
    'enum Region { RU = 0, EU = 1 }' \
    'enum Transport { Direct = 0, Bypass = 2 }' \
    'law ru_dpi_bypass: when r == Region::RU && dpi == true; forbid t == Transport::Direct' \
    'witness ru_dpi_bypass r=Region::RU, dpi=true, t=Transport::Direct -> pass' > "$cat_bad_law"

  cat_bad_topo="$tmp/bad_topo.law"
  printf '%s\n' \
    'edge Ingress -> Decision' \
    'edge Decision -> Tunnel' \
    'topology Ingress !-> Tunnel' > "$cat_bad_topo"

  cat_bad_enum="$tmp/bad_enum.law"
  printf '%s\n' \
    'enum Bad { A = 0, B = 0 }' > "$cat_bad_enum"

  p=0
  run_check "$cat_ok" 0 >/dev/null && p=$((p + 1))
  out_law="$(run_check "$cat_bad_law" 0 || true)"
  case "$out_law" in *'VIOLATION law:ru_dpi_bypass'*) p=$((p + 1)) ;; esac
  out_topo="$(run_check "$cat_bad_topo" 0 || true)"
  case "$out_topo" in *'VIOLATION topology:Ingress!->Tunnel path=Ingress->Decision->Tunnel'*) p=$((p + 1)) ;; esac
  out_enum="$(run_check "$cat_bad_enum" 0 || true)"
  case "$out_enum" in *'VIOLATION enum:Bad'*) p=$((p + 1)) ;; esac
  out_json="$(run_check "$cat_ok" 1 || true)"
  case "$out_json" in *'"ok": true'*) p=$((p + 1)) ;; esac

  if [ "$JSON_MODE" -eq 1 ]; then
    if [ "$p" -eq 5 ]; then
      echo '{"ok":true,"selftest":5,"total":5}'
    else
      echo "{\"ok\":false,\"selftest\":$p,\"total\":5}"
      exit 1
    fi
  else
    if [ "$p" -eq 5 ]; then
      echo "GS_LAW_CHECK_SELFTEST=PASS passed=5 total=5"
    else
      echo "GS_LAW_CHECK_SELFTEST=FAIL passed=$p total=5"
      exit 1
    fi
  fi
  exit 0
fi

if [ -z "$TARGET" ]; then
  echo "usage: scripts/gs-law-check.sh <manifest.law|dir> [--json] | --selftest [--json]" >&2
  exit 2
fi

run_check "$TARGET" "$JSON_MODE"
