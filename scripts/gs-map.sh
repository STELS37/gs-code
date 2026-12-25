#!/bin/sh
# Pillar 5 Navigation Tool: Compact Deterministic GS Program Map.
# Zero Node.js, zero Python, zero libc runtime. Pure POSIX sh + awk.
# Rejects symlinks (O_NOFOLLOW hygiene) before reading any file.
#
# Usage:
#   scripts/gs-map.sh --selftest
#   scripts/gs-map.sh <file-or-dir> [--json]

set -eu

usage() {
  echo "Usage: $0 [--selftest | <file-or-dir> [--json]]" >&2
}

if [ "$#" -lt 1 ]; then
  usage
  exit 2
fi

if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
  usage
  exit 0
fi

run_selftest() {
  sh -n "$0"
  _td="$(mktemp -d "${TMPDIR:-/tmp}/gs-map-self-XXXXXX")"
  trap 'rm -rf "$_td"' EXIT HUP INT TERM
  printf 'import std/bits\nrecord Frame {\n  a: int;\n};\nlaw frame_nonneg(a: int) = a >= 0;\neffect(stdin, stdout) fn entry(x: int) -> int = x;\n' > "$_td/sample.gs"
  _txt="$("$0" "$_td/sample.gs")"
  case "$_txt" in
    *"std/bits"*"Frame"*"frame_nonneg"*"entry"*) ;;
    *) echo "GS_MAP_SELFTEST=FAIL reason=text_missing_symbols got=$_txt" >&2; exit 1 ;;
  esac
  _js="$("$0" "$_td/sample.gs" --json)"
  case "$_js" in
    *'"imports":["std/bits"]'*'"name":"Frame"'*'"name":"entry"'*'"effects":"stdin,stdout"'*) ;;
    *) echo "GS_MAP_SELFTEST=FAIL reason=json_mismatch got=$_js" >&2; exit 1 ;;
  esac
  if "$0" "$_td/missing.gs" >/dev/null 2>&1; then
    echo "GS_MAP_SELFTEST=FAIL reason=missing_did_not_fail" >&2
    exit 1
  fi
  ln -s "$_td/sample.gs" "$_td/link.gs"
  if "$0" "$_td/link.gs" >/dev/null 2>&1; then
    echo "GS_MAP_SELFTEST=FAIL reason=symlink_did_not_fail" >&2
    exit 1
  fi
  printf 'GS_MAP_SELFTEST=PASS text=OK json=OK missing=FAIL_CLOSED symlink=REJECTED\n'
  exit 0
}

if [ "$1" = "--selftest" ]; then
  run_selftest
fi

TARGET="$1"
shift 1
FORMAT="text"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) FORMAT="json"; shift ;;
    *) echo "GS_MAP=FAIL reason=unknown_option opt=$1" >&2; exit 2 ;;
  esac
done

if [ -L "$TARGET" ]; then
  echo "GS_MAP=FAIL reason=symlink_rejected path=$TARGET" >&2
  exit 1
fi
if [ ! -e "$TARGET" ]; then
  echo "GS_MAP=FAIL reason=missing_path path=$TARGET" >&2
  exit 1
fi

map_file() {
  _file="$1"
  awk -v file="$_file" -v fmt="$FORMAT" '
  function trim(s) {
    sub(/^[ \t\r\n]+/, "", s)
    sub(/[ \t\r\n]+$/, "", s)
    return s
  }
  function jesc(s) {
    gsub(/\\/, "\\\\", s)
    gsub(/"/, "\\\"", s)
    return s
  }
  function close_prev_fn(ln) {
    if (cur_fn_idx > 0 && fn_end[cur_fn_idx] == 0) {
      fn_end[cur_fn_idx] = ln
    }
  }
  BEGIN {
    imp_n = 0; type_n = 0; hook_n = 0; fn_n = 0
    cur_fn_idx = 0; pending_eff = ""
    last_nonempty = 0
  }
  {
    raw = $0
    sub(/\/\/.*$/, "", raw)
    t = trim(raw)
    if (t == "") next
    last_nonempty = NR

    if (t ~ /^import[ \t]+/) {
      spec = t
      sub(/^import[ \t]+/, "", spec)
      sub(/[ \t]*;[ \t]*$/, "", spec)
      gsub(/^["\x27]|["\x27]$/, "", spec)
      if (spec != "") imp[++imp_n] = spec
      next
    }
    if (t ~ /^(record|view|enum)[ \t]+[A-Za-z_][A-Za-z0-9_]*/) {
      kind = t; sub(/[ \t]+.*$/, "", kind)
      name = t; sub(/^(record|view|enum)[ \t]+/, "", name); sub(/[ \t{(:].*$/, "", name)
      type_n++
      type_kind[type_n] = kind; type_name[type_n] = name; type_line[type_n] = NR
      next
    }
    if (t ~ /^(law|topology|machine)[ \t]+[A-Za-z_][A-Za-z0-9_]*/) {
      kind = t; sub(/[ \t]+.*$/, "", kind)
      name = t; sub(/^(law|topology|machine)[ \t]+/, "", name); sub(/[ \t{(:=].*$/, "", name)
      hook_n++
      hook_kind[hook_n] = kind; hook_name[hook_n] = name; hook_line[hook_n] = NR
      next
    }
    if (t ~ /^effect[ \t]*\([^)]*\)[ \t]*$/) {
      e = t; sub(/^effect[ \t]*\(/, "", e); sub(/\)[ \t]*$/, "", e)
      gsub(/[ \t]+/, "", e)
      pending_eff = e
      next
    }
    if (t ~ /^effect[ \t]*\([^)]*\)[ \t]+fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
      close_prev_fn(NR - 1)
      e = t; sub(/^effect[ \t]*\(/, "", e); sub(/\)[ \t]+fn.*$/, "", e)
      gsub(/[ \t]+/, "", e)
      name = t; sub(/^effect[ \t]*\([^)]*\)[ \t]+fn[ \t]+/, "", name); sub(/[ \t]*\(.*$/, "", name)
      fn_n++; fn_name[fn_n] = name; fn_start[fn_n] = NR; fn_end[fn_n] = 0
      fn_eff[fn_n] = (e != "" ? e : "pure"); pending_eff = ""; cur_fn_idx = fn_n
      fn_body[fn_n] = t
      next
    }
    if (t ~ /^fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
      close_prev_fn(NR - 1)
      name = t; sub(/^fn[ \t]+/, "", name); sub(/[ \t]*\(.*$/, "", name)
      fn_n++; fn_name[fn_n] = name; fn_start[fn_n] = NR; fn_end[fn_n] = 0
      fn_eff[fn_n] = (pending_eff != "" ? pending_eff : "pure"); pending_eff = ""; cur_fn_idx = fn_n
      fn_body[fn_n] = t
      next
    }
    if (cur_fn_idx > 0) {
      fn_body[cur_fn_idx] = fn_body[cur_fn_idx] " " t
    }
  }
  END {
    close_prev_fn(last_nonempty > 0 ? last_nonempty : NR)
    for (i = 1; i <= fn_n; i++) fn_def[fn_name[i]] = 1
    for (i = 1; i <= fn_n; i++) {
      rest = fn_body[i]
      sub(/^[^=]*=/, "", rest)
      cnt = 0
      delete seen_c
      while (match(rest, /[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/)) {
        tok = substr(rest, RSTART, RLENGTH)
        sub(/[ \t]*\($/, "", tok)
        if ((tok in fn_def) && tok != fn_name[i] && !(tok in seen_c)) {
          seen_c[tok] = 1; cnt++
        }
        rest = substr(rest, RSTART + RLENGTH)
      }
      fn_calls[i] = cnt
    }
    if (fmt == "json") {
      printf "{\"file\":\"%s\",\"lines\":%d,\"imports\":[", jesc(file), NR
      for (i = 1; i <= imp_n; i++) printf "%s\"%s\"", (i > 1 ? "," : ""), jesc(imp[i])
      printf "],\"types\":["
      for (i = 1; i <= type_n; i++) {
        printf "%s{\"kind\":\"%s\",\"name\":\"%s\",\"line\":%d}", (i > 1 ? "," : ""), jesc(type_kind[i]), jesc(type_name[i]), type_line[i]
      }
      printf "],\"hooks\":["
      for (i = 1; i <= hook_n; i++) {
        printf "%s{\"kind\":\"%s\",\"name\":\"%s\",\"line\":%d}", (i > 1 ? "," : ""), jesc(hook_kind[i]), jesc(hook_name[i]), hook_line[i]
      }
      printf "],\"functions\":["
      for (i = 1; i <= fn_n; i++) {
        printf "%s{\"name\":\"%s\",\"start\":%d,\"end\":%d,\"effects\":\"%s\",\"calls\":%d}", (i > 1 ? "," : ""), jesc(fn_name[i]), fn_start[i], fn_end[i], jesc(fn_eff[i]), fn_calls[i]
      }
      printf "]}\n"
    } else {
      printf "FILE %s (%d lines) imports=%d types=%d hooks=%d fns=%d\n", file, NR, imp_n, type_n, hook_n, fn_n
      if (imp_n > 0) {
        printf "  IMPORTS:"
        for (i = 1; i <= imp_n; i++) printf " %s", imp[i]
        printf "\n"
      }
      for (i = 1; i <= type_n; i++) printf "  TYPE %-6s %s L%d\n", type_kind[i], type_name[i], type_line[i]
      for (i = 1; i <= hook_n; i++) printf "  HOOK %-8s %s L%d\n", hook_kind[i], hook_name[i], hook_line[i]
      for (i = 1; i <= fn_n; i++) printf "  FN   %-32s L%d-%d eff=%s calls=%d\n", fn_name[i], fn_start[i], fn_end[i], fn_eff[i], fn_calls[i]
    }
  }
  ' "$_file"
}

if [ -f "$TARGET" ]; then
  map_file "$TARGET"
  exit 0
fi

if [ -d "$TARGET" ]; then
  _list="$(mktemp "${TMPDIR:-/tmp}/gs-map-list-XXXXXX")"
  trap 'rm -f "$_list"' EXIT HUP INT TERM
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
  _walk_gs "$TARGET" 4 | sort > "$_list"
  if [ "$FORMAT" = "json" ]; then
    printf '['
    _first=1
    while IFS= read -r _f; do
      [ -n "$_f" ] || continue
      [ -L "$_f" ] && continue
      if [ "$_first" = "0" ]; then printf ','; fi
      _first=0
      map_file "$_f" | tr -d '\n'
    done < "$_list"
    printf ']\n'
  else
    while IFS= read -r _f; do
      [ -n "$_f" ] || continue
      [ -L "$_f" ] && continue
      map_file "$_f"
    done < "$_list"
  fi
  exit 0
fi

echo "GS_MAP=FAIL reason=unsupported_path path=$TARGET" >&2
exit 1
