#!/bin/sh
# Pure-POSIX P5 Self-Evolving Stdlib semantic deduplication checker.
# Hashes each `fn <name>(<params>) -> <ret> = <body>;` in a .gs file with
# zero-libc gs_sha256.elf and matches against evolution/std-semantic-index.tsv
# so agents automatically reuse verified std/* functions instead of duplicating code.
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 /tmp scratch, 0 libc runtime)
#
# Usage: scripts/gs-std-dedup-check.sh <file.gs> [--strict] [--index <tsv>]
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
NATIVE_DEDUP="$ROOT_DIR/tools/gs-std-dedup/gs_std_dedup.elf"
AUTOFIX=0
DRY_RUN=0
AF_STRICT=0
AF_INDEX="$ROOT_DIR/evolution/std-semantic-index.tsv"
AF_TARGET=""
AF_PASS_ARGS=""
for _a in "$@"; do
  case "$_a" in
    --autofix) AUTOFIX=1 ;;
    --dry-run) DRY_RUN=1 ;;
  esac
done

if [ "$AUTOFIX" -eq 1 ]; then
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --autofix|--dry-run) shift ;;
      --strict) AF_STRICT=1; shift ;;
      --index) AF_INDEX="${2:-}"; shift 2 ;;
      -h|--help)
        echo "Usage: scripts/gs-std-dedup-check.sh <file.gs> [--autofix] [--dry-run] [--strict] [--index <tsv>]"
        exit 0
        ;;
      -*)
        echo "GS_STD_DEDUP_AUTOFIX=FAIL unknown_flag=$1" >&2
        exit 2
        ;;
      *)
        [ -z "$AF_TARGET" ] || { echo "GS_STD_DEDUP_AUTOFIX=FAIL extra_arg=$1" >&2; exit 2; }
        AF_TARGET="$1"; shift
        ;;
    esac
  done
  [ -n "$AF_TARGET" ] && [ -f "$AF_TARGET" ] || { echo "GS_STD_DEDUP_AUTOFIX=FAIL missing_target=$AF_TARGET" >&2; exit 2; }
  [ -f "$AF_INDEX" ] || { echo "GS_STD_DEDUP_AUTOFIX=FAIL missing_index=$AF_INDEX" >&2; exit 2; }
  [ -x "$NATIVE_DEDUP" ] || { echo "GS_STD_DEDUP_AUTOFIX=FAIL missing_binary=$NATIVE_DEDUP" >&2; exit 1; }
  _HRAW="$("$NATIVE_DEDUP" --index "$AF_INDEX" "$AF_TARGET" 2>/dev/null || true)"; _HINTS=""; while IFS= read -r _hl || [ -n "$_hl" ]; do case "$_hl" in "STD_DEDUP_HINT "*) _HINTS="${_HINTS}${_hl}
" ;; esac; done <<EOF_HR
$_HRAW
EOF_HR
  _HINTS=$(printf '%b' "$_HINTS")
  if [ -z "$_HINTS" ]; then
    echo "GS_STD_DEDUP_AUTOFIX=PASS fixed=0 dry_run=$DRY_RUN zero_libc=1"
    exit 0
  fi
  mkdir -p "$ROOT_DIR/.gs-cache"
  _AF_DIR="$ROOT_DIR/.gs-cache/.gs-dedup-af-$$"
  rm -rf "$_AF_DIR"
  mkdir -p "$_AF_DIR"
  _TMP_ORIG="$_AF_DIR/orig.gs"
  _TMP_WORK="$_AF_DIR/work.gs"
  trap 'rm -rf "$_AF_DIR"' EXIT HUP INT TERM
  cp "$AF_TARGET" "$_TMP_ORIG"
  cp "$AF_TARGET" "$_TMP_WORK"
  _FIXED=0
  _OLD_IFS="$IFS"
  IFS='
'
  for _line in $_HINTS; do
    IFS="$_OLD_IFS"
    _fn=""; _reuse=""
    case "$_line" in *" fn="*) _fn="${_line#* fn=}"; _fn="${_fn%% *}" ;; esac
    case "$_line" in *" reuse="*) _reuse="${_line#* reuse=}"; _reuse="${_reuse%% *}" ;; esac
    _mod="${_reuse%%:*}"
    _std_fn="${_reuse#*:}"
    [ -n "$_fn" ] && [ -n "$_mod" ] && [ -n "$_std_fn" ] || continue
    _mod_file="$ROOT_DIR/std/${_mod#std/}.gs"
    if [ ! -f "$_mod_file" ]; then
      echo "STD_DEDUP_AUTOFIX_SKIP fn=$_fn reason=missing_std_file file=$_mod_file" >&2
      continue
    fi
    if [ "$DRY_RUN" -eq 1 ]; then
      echo "STD_DEDUP_AUTOFIX_PLAN fn=$_fn import=$_mod replace_calls=$_std_fn file=$_mod_file"
      _FIXED=$((_FIXED + 1))
      continue
    fi
    # Add import if missing
    _hi=0; _t=$(printf '\t'); while IFS= read -r _il || [ -n "$_il" ]; do _it="${_il#${_il%%[![:space:]]*}}"; case "$_it" in "import ${_mod}"|"import ${_mod} "*|"import ${_mod}${_t}"*|"import ${_mod};"*|"import${_t}${_mod}"|"import${_t}${_mod} "*|"import${_t}${_mod}${_t}"*|"import${_t}${_mod};"*) _hi=1; break ;; esac; done < "$_TMP_WORK"
    if [ "$_hi" -eq 0 ]; then
      _imp_tmp="$_AF_DIR/imp.gs"
      { printf 'import %s\n' "$_mod"; cat "$_TMP_WORK"; } > "$_imp_tmp"
      mv -f "$_imp_tmp" "$_TMP_WORK"
    fi
    # Remove single-line duplicate fn definition and rewrite call sites if renamed
    _ed_tmp="$_AF_DIR/ed.gs"
    {
      while IFS= read -r _el || [ -n "$_el" ]; do
        _et="${_el#"${_el%%[! 	]*}"}"
        case "$_et" in
          "fn ${_fn}("*";"| "fn ${_fn} ("*";"|"fn ${_fn}("*"; "*|"fn ${_fn} ("*"; "*)
            _er="${_et#fn }"
            _er="${_er%"${_er##*[! 	]}"}"
            case "$_er" in *";") continue ;; esac
            ;;
        esac
        if [ "$_fn" != "$_std_fn" ]; then
          _rw_out=""; _rw_in="$_el"
          while :; do
            case "$_rw_in" in
              *"${_fn}("*)
                _rw_pre="${_rw_in%%"${_fn}("*}"
                _rw_post="${_rw_in#*"${_fn}("}"
                _rw_prev="${_rw_pre#"${_rw_pre%?}"}"
                case "$_rw_prev" in
                  [a-zA-Z0-9_]) _rw_out="${_rw_out}${_rw_pre}${_fn}(" ;;
                  *) _rw_out="${_rw_out}${_rw_pre}${_std_fn}(" ;;
                esac
                _rw_in="$_rw_post"
                ;;
              *) _el="${_rw_out}${_rw_in}"; break ;;
            esac
          done
        fi
        printf '%s\n' "$_el"
      done
    } < "$_TMP_WORK" > "$_ed_tmp"
    mv -f "$_ed_tmp" "$_TMP_WORK"
    _FIXED=$((_FIXED + 1))
  done
  IFS="$_OLD_IFS"
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "GS_STD_DEDUP_AUTOFIX=PASS fixed=$_FIXED dry_run=1 zero_libc=1"
    exit 0
  fi
  # Fail-closed verification before overwriting target
  _BEFORE=0; while IFS= read -r _hl || [ -n "$_hl" ]; do _BEFORE=$(( _BEFORE + 1 )); done <<EOF_HL
$_HINTS
EOF_HL
  _ARAW="$("$NATIVE_DEDUP" --index "$AF_INDEX" "$_TMP_WORK" 2>/dev/null || true)"; _AFTER=0; while IFS= read -r _al || [ -n "$_al" ]; do case "$_al" in "STD_DEDUP_HINT "*) _AFTER=$((_AFTER+1)) ;; esac; done <<EOF_AR
$_ARAW
EOF_AR
  if [ "$_AFTER" -ge "$_BEFORE" ] && [ "$_FIXED" -gt 0 ]; then
    echo "GS_STD_DEDUP_AUTOFIX=FAIL reason=hints_not_reduced before=$_BEFORE after=$_AFTER" >&2
    exit 1
  fi
  if [ "$AF_STRICT" -eq 1 ] && [ "$_AFTER" -gt 0 ]; then
    echo "GS_STD_DEDUP_AUTOFIX=FAIL reason=remaining_duplicates after=$_AFTER" >&2
    exit 1
  fi
  mv -f "$_TMP_WORK" "$AF_TARGET"
  echo "GS_STD_DEDUP_AUTOFIX=PASS fixed=$_FIXED remaining=$_AFTER dry_run=0 zero_libc=1"
  exit 0
fi

NATIVE_DEDUP="$ROOT_DIR/tools/gs-std-dedup/gs_std_dedup.elf"
if [ -x "$NATIVE_DEDUP" ] && [ "${GS_STD_DEDUP_FORCE_SH:-0}" != "1" ]; then
  _has_idx=0
  for _a in "$@"; do
    [ "$_a" = "--index" ] && _has_idx=1
  done
  if [ "$_has_idx" -eq 1 ]; then
    exec "$NATIVE_DEDUP" "$@"
  else
    exec "$NATIVE_DEDUP" --index "$ROOT_DIR/evolution/std-semantic-index.tsv" "$@"
  fi
fi
BIN_DIR="$ROOT_DIR/selfhost-pure-gs/bin"
ENV_EXEC="$BIN_DIR/gs_env_exec.elf"
GS_SHA256="$BIN_DIR/gs_sha256.elf"
INDEX="$ROOT_DIR/evolution/std-semantic-index.tsv"
STRICT=0
TARGET=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --strict) STRICT=1; shift ;;
    --index) INDEX="${2:-}"; shift 2 ;;
    -h|--help)
      echo "Usage: scripts/gs-std-dedup-check.sh <file.gs> [--strict] [--index <tsv>]"
      exit 0
      ;;
    -*)
      echo "GS_STD_DEDUP_CHECK=FAIL unknown_flag=$1" >&2
      exit 2
      ;;
    *)
      if [ -z "$TARGET" ]; then
        TARGET="$1"
      else
        echo "GS_STD_DEDUP_CHECK=FAIL extra_arg=$1" >&2
        exit 2
      fi
      shift
      ;;
  esac
done

[ -n "$TARGET" ] && [ -f "$TARGET" ] || { echo "GS_STD_DEDUP_CHECK=FAIL missing_target=$TARGET" >&2; exit 2; }
[ -f "$INDEX" ] || { echo "GS_STD_DEDUP_CHECK=FAIL missing_index=$INDEX" >&2; exit 2; }

if [ -x "$ENV_EXEC" ] && [ -x "$GS_SHA256" ]; then
  sha256_16() {
    set -- $("$ENV_EXEC" "$GS_SHA256" "$1")
    printf '%.16s' "$1"
  }
else
  sha256_16() {
    set -- $("$ROOT_DIR/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT_DIR/scripts/pure-gs/gs_release_seal.elf" --sha256 "$1")
    printf '%.16s' "$1"
  }
fi

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.std-dedup-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# Strip // line comments, flatten to space-separated stream, and split on ';'
{
  _tab=$(printf '\t')
  _acc=""
  while IFS= read -r _sl || [ -n "$_sl" ]; do
    _sl="${_sl%%//*}"
    _sl="${_sl%"$(printf '\r')"}"
    while [ "$_sl" != "${_sl#*$_tab}" ]; do _sl="${_sl%%$_tab*} ${_sl#*$_tab}"; done
    _acc="$_acc$_sl "
    while [ "$_acc" != "${_acc#*;}" ]; do
      printf '%s\n' "${_acc%%;*}"
      _acc="${_acc#*;}"
    done
  done < "$TARGET"
  [ -n "$_acc" ] && printf '%s\n' "$_acc"
} > "$WORK/stmts.txt"

INDEX_COUNT=0
while IFS= read -r _il || [ -n "$_il" ]; do
  case "$_il" in ""|\#*) ;; *) INDEX_COUNT=$((INDEX_COUNT + 1)) ;; esac
done < "$INDEX"
CHECKED=0
HINTS=0

while IFS= read -r stmt || [ -n "$stmt" ]; do
  # Trim leading/trailing spaces and collapse runs of spaces (pure POSIX)
  s="$stmt"
  s="${s#"${s%%[! ]*}"}"
  s="${s%"${s##*[! ]}"}"
  # Skip non-fn statements or anything before `fn `
  case "$s" in
    *"fn "*) ;;
    *) continue ;;
  esac
  # Strip any leading import/directives before `fn `
  case "$s" in
    fn\ *) ;;
    *)
      s="fn ${s#*fn }"
      ;;
  esac
  # Must contain `(` `)` `->` `=`
  case "$s" in
    fn\ *'('*')'*'->'*'='*) ;;
    *) continue ;;
  esac

  rest="${s#fn }"
  fn_name="${rest%%(*}"
  _s=""; for _sp in $fn_name; do _s="$_s$_sp"; done; fn_name="$_s"
  after_lp="${rest#*(}"
  params="${after_lp%%)*}"
  after_rp="${after_lp#*)}"
  after_arrow="${after_rp#*->}"
  ret="${after_arrow%%=*}"
  _s=""; for _sp in $ret; do _s="$_s$_sp"; done; ret="$_s"
  body="${after_arrow#*=}"

  _s=""; for _sp in $params; do _s="$_s$_sp"; done; norm_params="$_s"
  set -f
  _old_ifs="$IFS"
  IFS=' '
  # shellcheck disable=SC2086
  set -- $body
  IFS="$_old_ifs"
  norm_body="$*"
  set +f

  [ -n "$fn_name" ] && [ -n "$ret" ] && [ -n "$norm_body" ] || continue

  CHECKED=$((CHECKED + 1))
  printf '(%s)->%s=%s' "$norm_params" "$ret" "$norm_body" > "$WORK/sig.txt"
  h16="$(sha256_16 "$WORK/sig.txt")"

  # Lookup first matching canonical entry in evolution/std-semantic-index.tsv
  hit=""; _t=$(printf '\t'); while IFS= read -r _il || [ -n "$_il" ]; do case "$_il" in "${h16}${_t}"*) hit="$_il"; break ;; esac; done < "$INDEX"
  if [ -n "$hit" ]; then
    TAB="$(printf '\t')"
    IFS="$TAB" read -r _h mod std_fn _ret _dup std_file <<EOF
$hit
EOF
    HINTS=$((HINTS + 1))
    printf 'STD_DEDUP_HINT fn=%s canonical_sha16=%s reuse=%s:%s file=%s\n' \
      "$fn_name" "$h16" "$mod" "$std_fn" "$std_file"
  fi
done < "$WORK/stmts.txt"

if [ "$STRICT" -eq 1 ] && [ "$HINTS" -gt 0 ]; then
  echo "GS_STD_DEDUP_CHECK=FAIL reason=duplicate_std_found checked=$CHECKED hints=$HINTS index_entries=$INDEX_COUNT zero_libc=1" >&2
  exit 1
fi

echo "GS_STD_DEDUP_CHECK=PASS checked=$CHECKED hints=$HINTS index_entries=$INDEX_COUNT zero_libc=1"
