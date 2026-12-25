#!/bin/sh
# Pure-POSIX symbol-level context extractor for monolithic .gs files
# (0 Node, 0 Python, 0 awk-for-store, 0 perl, 0 ruby, 0 libc)
# Delegates to tools/gs-symbol-store/gs-symbol-store.sh when semantic-store
# flags (--index, --json, --sha256) are used.
#
# Pillar 5 (GS-P5-LAW-WITNESS-QUERY-PATCH):
#   Automatically attaches inline `law <name> { binds: ...; witness: ...; }`
#   blocks (and matching sibling *.law entries) for the queried <symbol>.
#   Flags: --no-laws (suppress attachment), --laws-only (emit only laws).
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
STORE="$SCRIPT_DIR/../tools/gs-symbol-store/gs-symbol-store.sh"

if [ "${1:-}" = "--index" ]; then
  shift
  exec "$STORE" index "$@"
fi

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <file.gs> <fn_name|--list> [--raw|--stats|--deps-only|--json|--sha256|--no-laws|--laws-only]" >&2
  exit 2
fi

attach_laws() {
  _src="$1"
  _sym="$2"
  [ -f "$_src" ] || return 0
  [ "$_sym" != "--list" ] || return 0

  _found=0
  _inline="$(awk -v sym="$_sym" '
    function trim(s) { sub(/^[ \t\r\n]+/, "", s); sub(/[ \t\r\n]+$/, "", s); return s }
    function binds_match(body, s,   m, list, n, i, tok) {
      if (!match(body, /binds[ \t]*:[^;]+/)) return 0
      list = substr(body, RSTART, RLENGTH)
      sub(/^binds[ \t]*:/, "", list)
      gsub(/[\[\]]/, "", list)
      n = split(list, m, ",")
      for (i = 1; i <= n; i++) {
        tok = trim(m[i])
        if (tok == s) return 1
      }
      return 0
    }
    {
      line = $0
      sub(/\/\/.*$/, "", line)
      if (!in_law && line ~ /^[ \t]*law[ \t]+[A-Za-z_][A-Za-z0-9_]*[ \t]*\{/) {
        in_law = 1
        buf = $0 "\n"
        clean_buf = line "\n"
        if (line ~ /\}/) {
          in_law = 0
          if (binds_match(clean_buf, sym)) printf "%s", buf
        }
        next
      }
      if (in_law) {
        buf = buf $0 "\n"
        clean_buf = clean_buf line "\n"
        if (line ~ /\}/) {
          in_law = 0
          if (binds_match(clean_buf, sym)) printf "%s", buf
        }
      }
    }
  ' "$_src")"

  if [ -n "$_inline" ]; then
    echo "=== attached_laws (symbol=$_sym source=$_src) ==="
    printf '%s\n' "$_inline"
    _found=1
  fi

  _dir="$(dirname -- "$_src")"
  for _lf in "$_dir"/*.law; do
    [ -f "$_lf" ] || continue
    _lmatch="$(awk -v sym="$_sym" '
      /^law[ \t]+/ && index($0, sym) > 0 {
        hdr = $0
        sub(/^law[ \t]+/, "", hdr)
        sub(/:.*$/, "", hdr)
        gsub(/[ \t]+/, "", hdr)
        keep[hdr] = 1
        print
        next
      }
      /^witness[ \t]+/ {
        wn = $2
        if (wn in keep) print
      }
    ' "$_lf")"
    if [ -n "$_lmatch" ]; then
      echo "=== attached_law_manifest (symbol=$_sym manifest=$_lf) ==="
      printf '%s\n' "$_lmatch"
      _found=1
    fi
  done

  return 0
}

NO_LAWS=0
LAWS_ONLY=0
PASSTHROUGH=0
for _arg in "$@"; do
  case "$_arg" in
    --context)
      _f="$1"; _s="$2"
      "$STORE" query "$_f" "$_s"
      echo ""
      attach_laws "$_f" "$_s"
      echo ""
      exec "$SCRIPT_DIR/gs-xray.sh" impact "$_f" "$_s"
      ;;
    --json|--sha256)
      exec "$STORE" query "$@"
      ;;
    --raw|--stats|--deps-only|--list)
      PASSTHROUGH=1
      ;;
    --no-laws)
      NO_LAWS=1
      ;;
    --laws-only)
      LAWS_ONLY=1
      ;;
  esac
done

Q_FILE="$1"
Q_SYM="$2"

if [ "$LAWS_ONLY" -eq 1 ]; then
  attach_laws "$Q_FILE" "$Q_SYM"
  exit 0
fi

if [ "$NO_LAWS" -eq 1 ] || [ "$PASSTHROUGH" -eq 1 ] || [ "$Q_SYM" = "--list" ]; then
  # Strip --no-laws before forwarding
  if [ "$NO_LAWS" -eq 1 ]; then
    set -- "$@" "__GS_Q_END__"
    while [ "$1" != "__GS_Q_END__" ]; do
      _a="$1"; shift
      [ "$_a" = "--no-laws" ] || set -- "$@" "$_a"
    done
    shift
  fi
  exec "$STORE" query "$@"
fi

"$STORE" query "$@"
attach_laws "$Q_FILE" "$Q_SYM"
