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

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
MANIFEST="$ROOT_DIR/std/manifest.tsv"
COMPILER="$SCRIPT_DIR/gs-selfhost-compile.sh"
RECORD_LOWER="$SCRIPT_DIR/gs-record-lower.sh"
SEMANTIC_LOWER="$SCRIPT_DIR/gs-semantic-lower.sh"
EFFECT_BPF="$SCRIPT_DIR/gs-effect-bpf.sh"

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
  _cd="$(cd "$(dirname "$_cp")" && pwd)"
  printf '%s/%s\n' "$_cd" "$(basename "$_cp")"
}

ENTRY_CANON="$(canon_path "$ENTRY")"
ORDER_FILE="$WORK/order.txt"

# Pure POSIX awk recursive DFS topological resolver.
# Function parameters are strictly local in POSIX awk, eliminating shell recursion clobbering.
awk -v root_dir="$ROOT_DIR" -v manifest="$MANIFEST" -v entry="$ENTRY_CANON" '
function trim(s) {
  sub(/^[ \t\r]+/, "", s)
  sub(/[ \t\r]+$/, "", s)
  return s
}
function dirname_of(p,    i) {
  for (i = length(p); i >= 1; i--) {
    if (substr(p, i, 1) == "/") {
      if (i == 1) return "/"
      return substr(p, 1, i - 1)
    }
  }
  return "."
}
function norm_path(p,    n, i, parts, stk, top, res) {
  n = split(p, parts, "/")
  top = 0
  for (i = 1; i <= n; i++) {
    if (parts[i] == "" || parts[i] == ".") continue
    if (parts[i] == "..") {
      if (top > 0) top--
      continue
    }
    stk[++top] = parts[i]
  }
  res = ""
  for (i = 1; i <= top; i++) res = res "/" stk[i]
  return res == "" ? "/" : res
}
function file_exists(p,    cmd, line, rc) {
  rc = getline line < p
  close(p)
  return rc >= 0
}
function load_manifest(    line, fields, n) {
  while ((getline line < manifest) > 0) {
    sub(/\r$/, "", line)
    if (line ~ /^#/ || trim(line) == "") continue
    n = split(line, fields, "\t")
    if (n >= 2) {
      std_path[fields[1]] = fields[2]
      std_deps[fields[1]] = (n >= 5 ? fields[5] : "-")
    }
  }
  close(manifest)
}
function resolve_spec(spec, from_dir) {
  if (substr(spec, 1, 4) == "std/") {
    if (!(spec in std_path)) {
      print "GS_BUILD_ERROR: unknown stdlib module \x27" spec "\x27 (not in std/manifest.tsv)" > "/dev/stderr"
      exit 1
    }
    return norm_path(root_dir "/" std_path[spec])
  }
  if (substr(spec, 1, 1) == "/") return norm_path(spec)
  return norm_path(from_dir "/" spec)
}
function extract_file_imports(path, arr,    line, cnt) {
  cnt = 0
  while ((getline line < path) > 0) {
    sub(/\/\/.*$/, "", line)
    line = trim(line)
    if (line ~ /^import[ \t]+/) {
      sub(/^import[ \t]+/, "", line)
      sub(/[ \t]*;[ \t]*$/, "", line)
      if ((substr(line, 1, 1) == "\"" && substr(line, length(line), 1) == "\"") ||
          (substr(line, 1, 1) == "\x27" && substr(line, length(line), 1) == "\x27")) {
        line = substr(line, 2, length(line) - 2)
      }
      if (length(line) > 0) arr[++cnt] = line
    }
  }
  close(path)
  return cnt
}
function visit(path, std_name,    dm_raw, dm_n, dm_arr, i, dmod, dpath, dir, imp_n, imp_arr, spec, tpath, tstd) {
  path = norm_path(path)
  if (state[path] == 2) return
  if (state[path] == 1) {
    print "GS_BUILD_ERROR: IMPORT_CYCLE detected involving " path > "/dev/stderr"
    exit 1
  }
  if (!file_exists(path)) {
    print "GS_BUILD_ERROR: missing imported module: " path > "/dev/stderr"
    exit 1
  }
  state[path] = 1

  # 1. Manifest-declared dependencies
  if (std_name != "" && (std_name in std_deps)) {
    dm_raw = std_deps[std_name]
    if (dm_raw != "" && dm_raw != "-") {
      dm_n = split(dm_raw, dm_arr, ",")
      for (i = 1; i <= dm_n; i++) {
        dmod = trim(dm_arr[i])
        if (dmod == "") continue
        if (!(dmod in std_path)) {
          print "GS_BUILD_ERROR: unknown manifest dep \x27" dmod "\x27 required by \x27" std_name "\x27" > "/dev/stderr"
          exit 1
        }
        dpath = norm_path(root_dir "/" std_path[dmod])
        visit(dpath, dmod)
      }
    }
  }

  # 2. Source-level import directives (copy into local array per frame)
  dir = dirname_of(path)
  imp_n = extract_file_imports(path, imp_arr)
  for (i = 1; i <= imp_n; i++) {
    spec = imp_arr[i]
    tpath = resolve_spec(spec, dir)
    tstd = (substr(spec, 1, 4) == "std/" ? spec : "")
    visit(tpath, tstd)
  }

  state[path] = 2
  order[++order_n] = path
}
BEGIN {
  load_manifest()
  order_n = 0
  visit(entry, "")
  for (i = 1; i <= order_n; i++) print order[i]
}
' > "$ORDER_FILE"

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
  awk '
    {
      line = $0
      sub(/\/\/.*$/, "", line)
      sub(/^[ \t]+/, "", line)
      if (line ~ /^import[ \t]+/) next
      print $0
    }
  ' "$1" > "$2"
}

lower_records() {
  _src="$1"
  _dst="$2"
  _schema_list="$3"
  if [ ! -f "$RECORD_LOWER" ]; then
    cp "$_src" "$_dst"
    return 0
  fi
  if [ ! -s "$_schema_list" ] && ! grep -qE '^[[:space:]]*(record|view)[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\{|::' "$_src"; then
    cp "$_src" "$_dst"
    return 0
  fi
  _lcmd="$WORK/run_lower.sh"
  {
    printf '#!/bin/sh\nset -eu\nexec sh "$1" "$2" "$3"'
    while IFS= read -r _s; do
      [ -n "$_s" ] || continue
      _sesc="$(printf '%s' "$_s" | sed "s/'/'\\\\''/g")"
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
  if [ ! -s "$_schema_list" ] && ! grep -qE '^[[:space:]]*(enum|machine|topology|law|node\()[[:space:]]*|[[:space:]]match[[:space:]]*\(|::can_transition\(' "$_src"; then
    cp "$_src" "$_dst"
    return 0
  fi
  _scmd="$WORK/run_sem_lower.sh"
  {
    printf '#!/bin/sh\nset -eu\nexec sh "$1" "$2" "$3"'
    while IFS= read -r _s; do
      [ -n "$_s" ] || continue
      _sesc="$(printf '%s' "$_s" | sed "s/'/'\\\\''/g")"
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
  if grep -qE '^[[:space:]]*(enum|machine|topology)[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\{' "$_raw"; then
    printf '%s\n' "$_raw" >> "$_sem_deps"
  fi
  if grep -qE '^[[:space:]]*(record|view)[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\{' "$_sem"; then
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
if [ -f "$EFFECT_BPF" ] && grep -qE '^[[:space:]]*effect[[:space:]]*\(' "$ENTRY_REC"; then
  sh "$EFFECT_BPF" --check "$ENTRY_REC" >/dev/null
  sh "$EFFECT_BPF" --strip "$ENTRY_REC" "$ENTRY_CLEAN"
else
  cp "$ENTRY_REC" "$ENTRY_CLEAN"
fi

# Build compiler invocation with --dep for every resolved dependency
_cmd_file="$WORK/run_compile.sh"
{
  printf '#!/bin/sh\nset -eu\nexec "$1" "$2" "$3"'
  for _arg in "$@"; do
    _escaped="$(printf '%s' "$_arg" | sed "s/'/'\\\\\\\\''/g")"
    printf " '%s'" "$_escaped"
  done
  while IFS= read -r _d; do
    _descaped="$(printf '%s' "$_d" | sed "s/'/'\\\\\\\\''/g")"
    printf " --dep '%s'" "$_descaped"
  done < "$_dep_args"
  printf '\n'
} > "$_cmd_file"
chmod +x "$_cmd_file"

sh "$_cmd_file" "$COMPILER" "$ENTRY_CLEAN" "$OUT"
