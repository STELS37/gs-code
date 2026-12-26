#!/bin/sh
# Zero-dependency pure-GS multi-module build driver (no Node, no Python, no libc).
# Resolves transitive `import std/<name>` and local `import "./path.gs"` directives
# against std/manifest.tsv in deterministic topological order with cycle detection,
# strips import lines into a temporary entry file, and invokes gs-selfhost-compile.sh.
#
# Usage:
#   scripts/gs-build.sh --list-std
#   scripts/gs-build.sh --list-deps <entry.gs>
#   scripts/gs-build.sh <entry.gs> <output.elf> [gs-selfhost-compile.sh options...]

set -eu

SCRIPT_DIR="$(cd "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT_DIR="$(_dp="$SCRIPT_DIR"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)"
MANIFEST="$ROOT_DIR/std/manifest.tsv"
COMPILER="$SCRIPT_DIR/gs-selfhost-compile.sh"
RECORD_LOWER="$SCRIPT_DIR/pure-gs/gs_record_lower_cli.elf"
SEMANTIC_LOWER="$SCRIPT_DIR/pure-gs/gs_semantic_lower_cli.elf"
EFFECT_BPF="$SCRIPT_DIR/pure-gs/gs_effect_bpf_cli.elf"

if [ ! -f "$MANIFEST" ]; then
  echo "GS_BUILD_ERROR: missing stdlib manifest: $MANIFEST" >&2
  exit 1
fi
if [ ! -f "$COMPILER" ]; then
  echo "GS_BUILD_ERROR: missing compiler driver: $COMPILER" >&2
  exit 1
fi

MODE="build"
if [ "$#" -lt 1 ]; then
  echo "Usage: $0 [--list-std|--list-deps <entry.gs>|<entry.gs> <output.elf> [opts...]]" >&2
  exit 2
fi

case "$1" in
  --list-std)
    cat "$MANIFEST"
    exit 0
    ;;
  --list-deps)
    if [ "$#" -lt 2 ]; then
      echo "Usage: $0 --list-deps <entry.gs>" >&2
      exit 2
    fi
    MODE="list-deps"
    ENTRY="$2"
    OUT=""
    shift 2
    ;;
  *)
    if [ "$#" -lt 2 ]; then
      echo "Usage: $0 <entry.gs> <output.elf> [gs-selfhost-compile.sh options...]" >&2
      exit 2
    fi
    ENTRY="$1"
    OUT="$2"
    shift 2
    ;;
esac

if [ ! -f "$ENTRY" ]; then
  echo "GS_BUILD_ERROR: missing entry source: $ENTRY" >&2
  exit 1
fi

mkdir -p "$ROOT_DIR/.gs-cache"
WORK="$ROOT_DIR/.gs-cache/.gs-build-$$"
rm -rf "$WORK"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

canon_path() {
  _cp="$1"
  _cd="$(cd "$(_dp="$_cp"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
  _cb="${_cp%/}"; _cb="${_cb##*/}"; printf '%s/%s\n' "$_cd" "${_cb:-/}"
}

ENTRY_CANON="$(canon_path "$ENTRY")"
ORDER_FILE="$WORK/order.txt"

BUILD_DEPS_ELF="$SCRIPT_DIR/pure-gs/gs_build_deps.elf"
if [ ! -x "$BUILD_DEPS_ELF" ]; then
  echo "GS_BUILD_ERROR: missing pure-GS resolver: $BUILD_DEPS_ELF" >&2
  exit 1
fi
"$BUILD_DEPS_ELF" "$ROOT_DIR" "$MANIFEST" "$ENTRY_CANON" > "$ORDER_FILE"

if [ "$MODE" = "list-deps" ]; then
  while IFS= read -r _p; do
    [ "$_p" = "$ENTRY_CANON" ] && continue
    printf '%s\n' "$_p"
  done < "$ORDER_FILE"
  exit 0
fi

# Strip `import ...` lines into clean temp files preserving topo order,
# then run zero-cost `record`/`view`/`bitfield` lowering when present.
strip_imports() {
  _t=$(printf '\t'); while IFS= read -r _il || [ -n "$_il" ]; do _it="${_il#${_il%%[![:space:]]*}}"; case "$_it" in "import "*|"import${_t}"*) ;; *) printf '%s\n' "$_il" ;; esac; done < "$1" > "$2"
}

lower_records() {
  _src="$1"
  _dst="$2"
  _schema_list="$3"
  if [ ! -f "$RECORD_LOWER" ]; then
    cp "$_src" "$_dst"
    return 0
  fi
  _hrec=0; _t=$(printf '\t'); while IFS= read -r _rl || [ -n "$_rl" ]; do _rt="${_rl#${_rl%%[![:space:]]*}}"; case "$_rt" in "record "[A-Za-z_]*|"record${_t}"[A-Za-z_]*|"view "[A-Za-z_]*|"view${_t}"[A-Za-z_]*|*"::"*) _hrec=1; break ;; esac; done < "$_src"
  if [ ! -s "$_schema_list" ] && [ "$_hrec" -eq 0 ]; then
    cp "$_src" "$_dst"
    return 0
  fi
  _lcmd="$WORK/run_lower.sh"
  {
    printf '#!/bin/sh\nset -eu\nexec sh "$1" "$2" "$3"'
    while IFS= read -r _s; do
      [ -n "$_s" ] || continue
      _sq_in="$_s"; _sq_out=""
      while :; do case "$_sq_in" in *"'"*) _sq_out="'\\''"; _sq_in="" ;; *) _sesc=""; break ;; esac; done
      printf " --schema '%s'" "$_sesc"
    done < "$_schema_list"
    printf '\n'
  } > "$_lcmd"
  chmod +x "$_lcmd"
  sh "$_lcmd" "$RECORD_LOWER" "$_src" "$_dst"
}

lower_semantic() {
  _src="$1"
  _dst="$2"
  _schema_list="$3"
  if [ ! -f "$SEMANTIC_LOWER" ]; then
    cp "$_src" "$_dst"
    return 0
  fi
  _hsem=0; _t=$(printf '\t'); while IFS= read -r _sl || [ -n "$_sl" ]; do _st="${_sl#${_sl%%[![:space:]]*}}"; case "$_st" in "enum "*|"enum${_t}"*|"machine "*|"machine${_t}"*|"topology "*|"topology${_t}"*|"law "*|"law${_t}"*|"node("*|"node${_t}"*|*" match("*|*" match ("*|*"${_t}match("*|*"::can_transition("*) _hsem=1; break ;; esac; done < "$_src"
  if [ ! -s "$_schema_list" ] && [ "$_hsem" -eq 0 ]; then
    cp "$_src" "$_dst"
    return 0
  fi
  _scmd="$WORK/run_sem_lower.sh"
  {
    printf '#!/bin/sh\nset -eu\nexec sh "$1" "$2" "$3"'
    while IFS= read -r _s; do
      [ -n "$_s" ] || continue
      _sq_in="$_s"; _sq_out=""
      while :; do case "$_sq_in" in *"'"*) _sq_out="'\\''"; _sq_in="" ;; *) _sesc=""; break ;; esac; done
      printf " --schema '%s'" "$_sesc"
    done < "$_schema_list"
    printf '\n'
  } > "$_scmd"
  chmod +x "$_scmd"
  sh "$_scmd" "$SEMANTIC_LOWER" "$_src" "$_dst"
}

DEP_IDX=0
_dep_args="$WORK/dep_args.txt"
_schema_deps="$WORK/schema_deps.txt"
_sem_deps="$WORK/sem_deps.txt"
: > "$_dep_args"
: > "$_schema_deps"
: > "$_sem_deps"
while IFS= read -r _p; do
  [ "$_p" = "$ENTRY_CANON" ] && continue
  DEP_IDX=$((DEP_IDX + 1))
  _raw="$WORK/dep_${DEP_IDX}.raw.gs"
  _sem="$WORK/dep_${DEP_IDX}.sem.gs"
  _clean="$WORK/dep_${DEP_IDX}.gs"
  strip_imports "$_p" "$_raw"
  lower_semantic "$_raw" "$_sem" "$_sem_deps"
  lower_records "$_sem" "$_clean" "$_schema_deps"
  _hemt=0; _t=$(printf '\t'); while IFS= read -r _sl || [ -n "$_sl" ]; do _st="${_sl#${_sl%%[![:space:]]*}}"; case "$_st" in "enum "[A-Za-z_]*|"enum${_t}"[A-Za-z_]*|"machine "[A-Za-z_]*|"machine${_t}"[A-Za-z_]*|"topology "[A-Za-z_]*|"topology${_t}"[A-Za-z_]*) _hemt=1; break ;; esac; done < "$_raw"
  if [ "$_hemt" -eq 1 ]; then
    printf '%s\n' "$_raw" >> "$_sem_deps"
  fi
  _hrec2=0; _t=$(printf '\t'); while IFS= read -r _rl || [ -n "$_rl" ]; do _rt="${_rl#${_rl%%[![:space:]]*}}"; case "$_rt" in "record "[A-Za-z_]*|"record${_t}"[A-Za-z_]*|"view "[A-Za-z_]*|"view${_t}"[A-Za-z_]*|*"::"*) _hrec2=1; break ;; esac; done < "$_sem"
  if [ "$_hrec2" -eq 1 ]; then
    printf '%s\n' "$_sem" >> "$_schema_deps"
  fi
  printf '%s\n' "$_clean" >> "$_dep_args"
done < "$ORDER_FILE"

ENTRY_RAW="$WORK/entry.raw.gs"
ENTRY_SEM="$WORK/entry.sem.gs"
ENTRY_REC="$WORK/entry.rec.gs"
ENTRY_CLEAN="$WORK/entry.gs"
strip_imports "$ENTRY_CANON" "$ENTRY_RAW"
lower_semantic "$ENTRY_RAW" "$ENTRY_SEM" "$_sem_deps"
lower_records "$ENTRY_SEM" "$ENTRY_REC" "$_schema_deps"
_heff=0; _t=$(printf '\t'); while IFS= read -r _el || [ -n "$_el" ]; do _et="${_el#${_el%%[![:space:]]*}}"; case "$_et" in "effect("*|"effect ("*|"effect${_t}("*) _heff=1; break ;; esac; done < "$ENTRY_REC"
if [ -f "$EFFECT_BPF" ] && [ "$_heff" -eq 1 ]; then
  "$EFFECT_BPF" --check "$ENTRY_REC" >/dev/null
  "$EFFECT_BPF" --strip "$ENTRY_REC" "$ENTRY_CLEAN"
else
  cp "$ENTRY_REC" "$ENTRY_CLEAN"
fi

# Build compiler invocation with --dep for every resolved dependency
_cmd_file="$WORK/run_compile.sh"
{
  printf '#!/bin/sh\nset -eu\nexec "$1" "$2" "$3"'
  for _arg in "$@"; do
    _sq_in="$_arg"; _sq_out=""
    while :; do case "$_sq_in" in *"'"*) _sq_out="${_sq_out}${_sq_in%%\'*}'\\''"; _sq_in="${_sq_in#*\'}" ;; *) _escaped="${_sq_out}${_sq_in}"; break ;; esac; done
    printf " '%s'" "$_escaped"
  done
  while IFS= read -r _d; do
    _sq_in="$_d"; _sq_out=""
    while :; do case "$_sq_in" in *"'"*) _sq_out="${_sq_out}${_sq_in%%\'*}'\\''"; _sq_in="${_sq_in#*\'}" ;; *) _descaped="${_sq_out}${_sq_in}"; break ;; esac; done
    printf " --dep '%s'" "$_descaped"
  done < "$_dep_args"
  printf '\n'
} > "$_cmd_file"
chmod +x "$_cmd_file"

sh "$_cmd_file" "$COMPILER" "$ENTRY_CLEAN" "$OUT"
