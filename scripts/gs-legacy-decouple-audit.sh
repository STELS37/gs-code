#!/bin/sh
# Pure POSIX sh + awk read-only audit of live external callers referencing
# scripts/legacy-archive/* grouped by src/*.mjs and test/*.mjs root.
# Usage:
#   scripts/gs-legacy-decouple-audit.sh [--root <dir>] [--json]
#   scripts/gs-legacy-decouple-audit.sh --selftest
set -eu

usage() {
  echo "Usage: $0 [--selftest | [--root <dir>] [--json]]" >&2
}

run_selftest() {
  sh -n "$0"
  _td="$(mktemp -d "${TMPDIR:-/tmp}/gs-legacy-audit-self-XXXXXX")"
  trap 'rm -rf "$_td"' EXIT HUP INT TERM
  mkdir -p "$_td/scripts/legacy-archive" "$_td/src" "$_td/test"
  printf '// dead\n' > "$_td/scripts/legacy-archive/dead_mod.mjs"
  printf '// live\n' > "$_td/scripts/legacy-archive/live_mod.mjs"
  printf '# readme\n' > "$_td/scripts/legacy-archive/README.md"
  printf 'import "../scripts/legacy-archive/live_mod.mjs";\n' > "$_td/src/caller_a.mjs"
  printf 'import "../scripts/legacy-archive/live_mod.mjs";\n' > "$_td/test/caller_b.mjs"
  _txt="$("$0" --root "$_td")"
  case "$_txt" in *"total=2"*) ;; *) echo "GS_LEGACY_AUDIT_SELFTEST=FAIL txt_total got=$_txt" >&2; exit 1 ;; esac
  case "$_txt" in *"unlocked=1"*) ;; *) echo "GS_LEGACY_AUDIT_SELFTEST=FAIL txt_unlocked got=$_txt" >&2; exit 1 ;; esac
  case "$_txt" in *"referenced=1"*) ;; *) echo "GS_LEGACY_AUDIT_SELFTEST=FAIL txt_referenced got=$_txt" >&2; exit 1 ;; esac
  case "$_txt" in *"dead_mod.mjs"*) ;; *) echo "GS_LEGACY_AUDIT_SELFTEST=FAIL txt_dead got=$_txt" >&2; exit 1 ;; esac
  case "$_txt" in *"src/caller_a.mjs"*) ;; *) echo "GS_LEGACY_AUDIT_SELFTEST=FAIL txt_caller_a got=$_txt" >&2; exit 1 ;; esac
  _js="$("$0" --root "$_td" --json)"
  case "$_js" in *'"total":2'*'"unlocked":1'*'"referenced":1'*) ;; *) echo "GS_LEGACY_AUDIT_SELFTEST=FAIL json got=$_js" >&2; exit 1 ;; esac
  printf 'GS_LEGACY_AUDIT_SELFTEST=PASS total=2 unlocked=1 referenced=1 json=OK\n'
  exit 0
}

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
FORMAT="text"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --selftest) run_selftest ;;
    --json) FORMAT="json"; shift ;;
    --root)
      [ "$#" -ge 2 ] || { usage; exit 2; }
      ROOT="$2"
      shift 2
      ;;
    -h|--help) usage; exit 0 ;;
    *) echo "GS_LEGACY_AUDIT=FAIL unknown_arg=$1" >&2; exit 2 ;;
  esac
done

ARCH_DIR="$ROOT/scripts/legacy-archive"
if [ ! -d "$ARCH_DIR" ]; then
  echo "GS_LEGACY_AUDIT=FAIL missing_dir=$ARCH_DIR" >&2
  exit 1
fi

_tmp_arch="$(mktemp "${TMPDIR:-/tmp}/gs-legacy-arch-XXXXXX")"
_tmp_callers="$(mktemp "${TMPDIR:-/tmp}/gs-legacy-callers-XXXXXX")"
trap 'rm -f "$_tmp_arch" "$_tmp_callers"' EXIT HUP INT TERM

# List non-README files in scripts/legacy-archive/ (sorted deterministically)
find "$ARCH_DIR" -type f ! -name 'README.md' | LC_ALL=C sort | while IFS= read -r _p; do
  _rel="${_p#"$ARCH_DIR"/}"
  _base="${_p##*/}"
  printf '%s\t%s\n' "$_rel" "$_base"
done > "$_tmp_arch"

# Single-pass reference scan across src/*.mjs and test/*.mjs (read-only)
{
  for _d in src test; do
    if [ -d "$ROOT/$_d" ]; then
      find "$ROOT/$_d" -type f -name '*.mjs' | LC_ALL=C sort
    fi
  done
} | while IFS= read -r _cf; do
  _crel="${_cf#"$ROOT"/}"
  awk -v caller="$_crel" '
    NR == FNR {
      rel[n] = $1; base[n] = $2; n++
      next
    }
    {
      for (i = 0; i < n; i++) {
        if (index($0, base[i]) > 0) {
          k = rel[i] "\t" caller
          if (!seen[k]++) print k
        }
      }
    }
  ' "$_tmp_arch" "$_cf"
done | LC_ALL=C sort -u > "$_tmp_callers"

awk -F'\t' -v fmt="$FORMAT" -v root="$ROOT" '
  function jesc(s) {
    gsub(/\\/, "\\\\", s)
    gsub(/"/, "\\\"", s)
    return s
  }
  BEGIN { n = 0 }
  FILENAME == ARGV[1] {
    if (NF >= 1 && $1 != "") {
      rel[n] = $1
      is_arch[$1] = 1
      n++
    }
    next
  }
  FILENAME == ARGV[2] {
    if (NF >= 2 && ($1 in is_arch)) {
      ref_cnt[$1]++
      by_caller[$2]++
    }
    next
  }
  END {
    unlocked = 0; referenced = 0
    for (i = 0; i < n; i++) {
      if (ref_cnt[rel[i]] > 0) referenced++
      else unlocked++
    }
    if (fmt == "json") {
      printf "{\"total\":%d,\"unlocked\":%d,\"referenced\":%d,\"unlocked_files\":[", n, unlocked, referenced
      first = 1
      for (i = 0; i < n; i++) {
        if (ref_cnt[rel[i]] == 0) {
          if (!first) printf ","
          printf "\"%s\"", jesc(rel[i])
          first = 0
        }
      }
      printf "],\"by_caller\":{"
      first = 1
      for (c in by_caller) {
        if (!first) printf ","
        printf "\"%s\":%d", jesc(c), by_caller[c]
        first = 0
      }
      printf "}}\n"
    } else {
      printf "GS_LEGACY_DECOUPLE_AUDIT total=%d unlocked=%d referenced=%d\n", n, unlocked, referenced
      if (unlocked > 0) {
        print "UNLOCKED:"
        for (i = 0; i < n; i++) {
          if (ref_cnt[rel[i]] == 0) printf "  %s\n", rel[i]
        }
      }
      if (referenced > 0) {
        print "REFERENCED_BY_CALLER:"
        for (c in by_caller) {
          printf "  %s (%d archive refs)\n", c, by_caller[c]
        }
      }
    }
  }
' "$_tmp_arch" "$_tmp_callers"
