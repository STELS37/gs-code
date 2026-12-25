#!/bin/sh
# Pillar 5 Navigation Tool: Bidirectional Blast-Radius Analyzer for GS symbols.
# Zero Node.js, zero Python, zero libc runtime. Pure POSIX sh + awk.
# Rejects symlinks (O_NOFOLLOW hygiene) before reading any file.
#
# Returns:
#   - line range (start..end)
#   - direct callers and callees
#   - declared and transitive effect(...) envelope
#   - attached law hooks referencing <symbol>
#
# Usage:
#   scripts/gs-impact.sh --selftest
#   scripts/gs-impact.sh <file.gs> <symbol> [--json]

set -eu

usage() {
  echo "Usage: $0 [--selftest | <file.gs> <symbol> [--json]]" >&2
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
  _td="$(mktemp -d "${TMPDIR:-/tmp}/gs-impact-self-XXXXXX")"
  trap 'rm -rf "$_td"' EXIT HUP INT TERM
  cat_src="$_td/sample.gs"
  printf 'effect(stdin) fn leaf(x: int) -> int = x + 1;\neffect(stdin) fn mid(x: int) -> int = leaf(x) * 2;\neffect(stdin, stdout) fn top(x: int) -> int = mid(x) + leaf(x);\nlaw leaf_pos(x: int) = leaf(x) >= 1;\n' > "$cat_src"
  _txt="$("$0" "$cat_src" leaf)"
  case "$_txt" in
    *"EFF_TRANSITIVE: stdin"*"CALLERS: mid top"*"CALLEES: (none)"*"LAWS: leaf_pos"*) ;;
    *) echo "GS_IMPACT_SELFTEST=FAIL reason=text_mismatch got=$_txt" >&2; exit 1 ;;
  esac
  _js="$("$0" "$cat_src" mid --json)"
  case "$_js" in
    *'"symbol":"mid"'*'"transitive_effects":"stdin"'*'"callers":["top"]'*'"callees":["leaf"]'*) ;;
    *) echo "GS_IMPACT_SELFTEST=FAIL reason=json_mismatch got=$_js" >&2; exit 1 ;;
  esac
  if "$0" "$cat_src" nonexistent >/dev/null 2>&1; then
    echo "GS_IMPACT_SELFTEST=FAIL reason=missing_symbol_did_not_fail" >&2
    exit 1
  fi
  ln -s "$cat_src" "$_td/link.gs"
  if "$0" "$_td/link.gs" leaf >/dev/null 2>&1; then
    echo "GS_IMPACT_SELFTEST=FAIL reason=symlink_did_not_fail" >&2
    exit 1
  fi
  printf 'GS_IMPACT_SELFTEST=PASS callers=OK callees=OK laws=OK effects=OK json=OK missing=FAIL_CLOSED symlink=REJECTED\n'
  exit 0
}

if [ "$1" = "--selftest" ]; then
  run_selftest
fi

if [ "$#" -lt 2 ]; then
  usage
  exit 2
fi

FILE="$1"
SYMBOL="$2"
shift 2
FORMAT="text"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) FORMAT="json"; shift ;;
    *) echo "GS_IMPACT=FAIL reason=unknown_option opt=$1" >&2; exit 2 ;;
  esac
done

if [ -L "$FILE" ]; then
  echo "GS_IMPACT=FAIL reason=symlink_rejected path=$FILE" >&2
  exit 1
fi
if [ ! -f "$FILE" ]; then
  echo "GS_IMPACT=FAIL reason=missing_file path=$FILE" >&2
  exit 1
fi

awk -v file="$FILE" -v sym="$SYMBOL" -v fmt="$FORMAT" '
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
function sort_arr(arr, n,    i, j, tmp) {
  for (i = 1; i <= n; i++) {
    for (j = i + 1; j <= n; j++) {
      if (arr[j] < arr[i]) { tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp }
    }
  }
}
function close_prev_fn(ln) {
  if (cur_fn_idx > 0 && fn_end[cur_fn_idx] == 0) {
    fn_end[cur_fn_idx] = ln
  }
}
function add_eff_set(fn_i, eff_str,    parts, n, k, e) {
  n = split(eff_str, parts, ",")
  for (k = 1; k <= n; k++) {
    e = trim(parts[k])
    if (e == "" || e == "pure") continue
    fn_decl_eff[fn_i, e] = 1
    if (!(e in seen_eff_name)) {
      seen_eff_name[e] = 1
      all_effs[++all_effs_n] = e
    }
  }
}
BEGIN {
  fn_n = 0; law_n = 0; all_effs_n = 0
  cur_fn_idx = 0; pending_eff = ""; last_nonempty = 0
}
{
  raw = $0
  sub(/\/\/.*$/, "", raw)
  t = trim(raw)
  if (t == "") next
  last_nonempty = NR

  if (t ~ /^law[ \t]+[A-Za-z_][A-Za-z0-9_]*/) {
    lname = t; sub(/^law[ \t]+/, "", lname); sub(/[ \t{(:=].*$/, "", lname)
    law_n++; law_name[law_n] = lname; law_body[law_n] = t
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
    fn_n++; fn_name[fn_n] = name; fn_idx[name] = fn_n
    fn_start[fn_n] = NR; fn_end[fn_n] = 0
    fn_eff_str[fn_n] = (e != "" ? e : "pure")
    add_eff_set(fn_n, fn_eff_str[fn_n])
    pending_eff = ""; cur_fn_idx = fn_n
    fn_body[fn_n] = t
    next
  }
  if (t ~ /^fn[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/) {
    close_prev_fn(NR - 1)
    name = t; sub(/^fn[ \t]+/, "", name); sub(/[ \t]*\(.*$/, "", name)
    fn_n++; fn_name[fn_n] = name; fn_idx[name] = fn_n
    fn_start[fn_n] = NR; fn_end[fn_n] = 0
    fn_eff_str[fn_n] = (pending_eff != "" ? pending_eff : "pure")
    add_eff_set(fn_n, fn_eff_str[fn_n])
    pending_eff = ""; cur_fn_idx = fn_n
    fn_body[fn_n] = t
    next
  }
  if (cur_fn_idx > 0) {
    fn_body[cur_fn_idx] = fn_body[cur_fn_idx] " " t
  }
}
END {
  close_prev_fn(last_nonempty > 0 ? last_nonempty : NR)
  if (!(sym in fn_idx)) {
    printf "GS_IMPACT=FAIL reason=symbol_not_found symbol=%s file=%s\n", sym, file > "/dev/stderr"
    exit 1
  }
  target_i = fn_idx[sym]

  # Build direct call edges
  for (i = 1; i <= fn_n; i++) {
    rest = fn_body[i]
    sub(/^[^=]*=/, "", rest)
    while (match(rest, /[A-Za-z_][A-Za-z0-9_]*[ \t]*\(/)) {
      tok = substr(rest, RSTART, RLENGTH)
      sub(/[ \t]*\($/, "", tok)
      if ((tok in fn_idx) && tok != fn_name[i]) {
        edge[i, fn_idx[tok]] = 1
      }
      rest = substr(rest, RSTART + RLENGTH)
    }
  }

  # Transitive effect envelope fixed-point
  for (i = 1; i <= fn_n; i++) {
    for (e_i = 1; e_i <= all_effs_n; e_i++) {
      e = all_effs[e_i]
      if ((i SUBSEP e) in fn_decl_eff) req_eff[i, e] = 1
    }
  }
  changed = 1
  while (changed) {
    changed = 0
    for (i = 1; i <= fn_n; i++) {
      for (j = 1; j <= fn_n; j++) {
        if (!((i SUBSEP j) in edge)) continue
        for (e_i = 1; e_i <= all_effs_n; e_i++) {
          e = all_effs[e_i]
          if (((j SUBSEP e) in req_eff) && !((i SUBSEP e) in req_eff)) {
            req_eff[i, e] = 1
            changed = 1
          }
        }
      }
    }
  }

  callers_n = 0; callees_n = 0; laws_n = 0
  for (i = 1; i <= fn_n; i++) {
    if ((i SUBSEP target_i) in edge) callers[++callers_n] = fn_name[i]
    if ((target_i SUBSEP i) in edge) callees[++callees_n] = fn_name[i]
  }
  sort_arr(callers, callers_n)
  sort_arr(callees, callees_n)

  for (l = 1; l <= law_n; l++) {
    if (law_body[l] ~ ("(^|[^A-Za-z0-9_])" sym "([^A-Za-z0-9_]|$)")) {
      laws[++laws_n] = law_name[l]
    }
  }
  sort_arr(laws, laws_n)

  trans_eff = ""
  te_n = 0
  for (e_i = 1; e_i <= all_effs_n; e_i++) {
    e = all_effs[e_i]
    if ((target_i SUBSEP e) in req_eff) te_arr[++te_n] = e
  }
  sort_arr(te_arr, te_n)
  for (i = 1; i <= te_n; i++) trans_eff = (trans_eff == "" ? te_arr[i] : trans_eff "," te_arr[i])
  if (trans_eff == "") trans_eff = "pure"

  if (fmt == "json") {
    printf "{\"file\":\"%s\",\"symbol\":\"%s\",\"start\":%d,\"end\":%d,\"declared_effects\":\"%s\",\"transitive_effects\":\"%s\",\"callers\":[",
      jesc(file), jesc(sym), fn_start[target_i], fn_end[target_i], jesc(fn_eff_str[target_i]), jesc(trans_eff)
    for (i = 1; i <= callers_n; i++) printf "%s\"%s\"", (i > 1 ? "," : ""), jesc(callers[i])
    printf "],\"callees\":["
    for (i = 1; i <= callees_n; i++) printf "%s\"%s\"", (i > 1 ? "," : ""), jesc(callees[i])
    printf "],\"laws\":["
    for (i = 1; i <= laws_n; i++) printf "%s\"%s\"", (i > 1 ? "," : ""), jesc(laws[i])
    printf "]}\n"
  } else {
    printf "IMPACT %s :: %s (L%d-%d)\n", file, sym, fn_start[target_i], fn_end[target_i]
    printf "  EFF_DECLARED:   %s\n", fn_eff_str[target_i]
    printf "  EFF_TRANSITIVE: %s\n", trans_eff
    printf "  CALLERS:"
    if (callers_n == 0) printf " (none)"
    else for (i = 1; i <= callers_n; i++) printf " %s", callers[i]
    printf "\n  CALLEES:"
    if (callees_n == 0) printf " (none)"
    else for (i = 1; i <= callees_n; i++) printf " %s", callees[i]
    printf "\n  LAWS:"
    if (laws_n == 0) printf " (none)"
    else for (i = 1; i <= laws_n; i++) printf " %s", laws[i]
    printf "\n"
  }
}
' "$FILE"
