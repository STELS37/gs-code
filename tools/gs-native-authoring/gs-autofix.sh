#!/bin/sh
# Pure-POSIX + zero-libc pure-GS Authoring Kernel v2 CLI.
# ZERO Node.js, ZERO Python, ZERO awk, ZERO perl, ZERO ruby, ZERO libc.
#
# Usage:
#   scripts/gs autofix [--json] [--check] [--repair] [--build] <file.gs|->

set -eu

case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
TOOL_DIR=$(CDPATH= cd -- "$_sd" && pwd)
ROOT=$(CDPATH= cd -- "$TOOL_DIR/../.." && pwd)
KERNEL_SRC="$TOOL_DIR/authoring_kernel.gs"
KERNEL_ELF="$TOOL_DIR/gs_authoring_kernel.elf"
COMPILER="$ROOT/scripts/gs-selfhost-compile.sh"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
PACK_LE="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
U8_TO_I32="$ROOT/selfhost-pure-gs/bin/gs_u8_to_i32le.elf"
OD_READ="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"
CORE_UTIL="$ROOT/selfhost-pure-gs/bin/gs_core_util.elf"

JSON_MODE=0
CHECK_MODE=0
REPAIR_MODE=0
BUILD_MODE=0
TARGET=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --json) JSON_MODE=1; shift ;;
    --check) CHECK_MODE=1; shift ;;
    --repair) REPAIR_MODE=1; shift ;;
    --build) BUILD_MODE=1; shift ;;
    -h|--help)
      cat << 'EOF'
Usage: scripts/gs autofix [--json] [--check] [--repair] [--build] <file.gs|->

Deterministic zero-libc authoring & diagnostics kernel v2 (pure-GS ELF64 + pure-POSIX).
  --json    Emit structured JSON report (rules, diagnostics, zero_libc, kernel_signal)
  --check   Exit 1 if normalization fixes or idiom diagnostics are found
  --repair  Enable deterministic repair pass (aliases, hygiene, block/if/slice lowering)
  --build   Rebuild tools/gs-native-authoring/gs_authoring_kernel.elf from authoring_kernel.gs
EOF
      exit 0
      ;;
    -) TARGET="-"; shift ;;
    -*)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
    *)
      TARGET="$1"
      shift
      ;;
  esac
done

if [ "$BUILD_MODE" -eq 1 ]; then
  sh "$COMPILER" "$KERNEL_SRC" "$KERNEL_ELF" --ordinal 0 --regions 1 --scalars 0 --geo 65536,0,0 --scalar-result
  chmod 755 "$KERNEL_ELF"
  if [ -z "$TARGET" ]; then
    echo "GS_NATIVE_AUTHORING_BUILD=OK bytes=$(wc -c < "$KERNEL_ELF" | tr -d ' ')"
    exit 0
  fi
fi

if [ -z "$TARGET" ]; then
  TARGET="-"
fi

TMPDIR_AF="$(mktemp -d "${TMPDIR:-/tmp}/gs-autofix.XXXXXX")"
trap 'rm -rf "$TMPDIR_AF"' EXIT HUP INT TERM

IN_FILE="$TMPDIR_AF/input.gs"
if [ "$TARGET" = "-" ]; then
  cat > "$IN_FILE"
else
  if [ ! -f "$TARGET" ]; then
    echo "Missing input file: $TARGET" >&2
    exit 1
  fi
  cat "$TARGET" > "$IN_FILE"
fi

# 1. Run pure-GS zero-libc ELF64 classifier kernel (--regions 1 --scalars 0 --geo 32,0,0 --scalar-result)
#    k.in  = u64le(SRC_LEN) + i32le[SRC_LEN] code units
#    k.out = i64le bitmask (read from stdin via gs_od_read.elf i64)
KERNEL_ELF_BYTES=0
KERNEL_SIGNAL=0
ZERO_LIBC=false
if [ -x "$KERNEL_ELF" ] && [ -x "$ENV_EXEC" ] && [ -x "$PACK_LE" ] && [ -x "$U8_TO_I32" ] && [ -x "$OD_READ" ] && [ -x "$CORE_UTIL" ]; then
  KERNEL_ELF_BYTES="$("$CORE_UTIL" size "$KERNEL_ELF")"
  SRC_LEN="$("$CORE_UTIL" size "$IN_FILE")"
  K_SRC="$IN_FILE"
  K_LEN="$SRC_LEN"
  if [ "$K_LEN" -gt 65536 ]; then
    head -c 65536 "$IN_FILE" > "$TMPDIR_AF/k.slice"
    K_SRC="$TMPDIR_AF/k.slice"
    K_LEN=65536
  fi
  if ! readelf -d "$KERNEL_ELF" 2>/dev/null | grep -q 'NEEDED'; then
    ZERO_LIBC=true
  fi
  {
    "$PACK_LE" u64 "$K_LEN"
    if [ "$K_LEN" -gt 0 ]; then
      "$ENV_EXEC" "$U8_TO_I32" < "$K_SRC"
    fi
  } > "$TMPDIR_AF/k.in"
  if "$ENV_EXEC" "$KERNEL_ELF" < "$TMPDIR_AF/k.in" > "$TMPDIR_AF/k.out" 2>/dev/null && [ -s "$TMPDIR_AF/k.out" ]; then
    _sig="$("$OD_READ" i64 < "$TMPDIR_AF/k.out")"
    KERNEL_SIGNAL="${_sig%% *}"
    [ -n "$KERNEL_SIGNAL" ] || KERNEL_SIGNAL=0
  fi
fi

# 2. Pure-POSIX deterministic normalization rules (v1 + v2)
CUR_FILE="$TMPDIR_AF/cur.gs"
NEXT_FILE="$TMPDIR_AF/next.gs"
cp "$IN_FILE" "$CUR_FILE"

FIXES_JSON=""
FIXES_COUNT=0
add_fix() {
  _rule="$1"
  _desc="$2"
  FIXES_COUNT=$((FIXES_COUNT + 1))
  _entry="{\"rule\":\"$_rule\",\"description\":\"$_desc\"}"
  if [ -n "$FIXES_JSON" ]; then
    FIXES_JSON="${FIXES_JSON},${_entry}"
  else
    FIXES_JSON="$_entry"
  fi
}

apply_sed_rule() {
  _rule="$1"
  _desc="$2"
  shift 2
  sed "$@" "$CUR_FILE" > "$NEXT_FILE"
  if ! cmp -s "$CUR_FILE" "$NEXT_FILE"; then
    cp "$NEXT_FILE" "$CUR_FILE"
    add_fix "$_rule" "$_desc"
  fi
}

# Rule 0a: strip reasoning preamble before </think>
if grep -q '</think>' "$CUR_FILE"; then
  sed '1,/<\/think>/d' "$CUR_FILE" > "$NEXT_FILE"
  if ! cmp -s "$CUR_FILE" "$NEXT_FILE" && [ -s "$NEXT_FILE" ]; then
    cp "$NEXT_FILE" "$CUR_FILE"
    add_fix "strip-think-preamble" "Stripped </think> reasoning preamble"
  fi
fi

# Rule 0b: strip markdown code fence markers (``` / ```gs / etc.)
apply_sed_rule "strip-markdown-fence" "Stripped markdown code fence markers" \
  -E '/^[[:space:]]*```[A-Za-z0-9_-]*[[:space:]]*$/d'

# Rule 0d: collapse duplicate empty semicolons (`; ;` -> `;`)
apply_sed_rule "collapse-empty-semicolons" "Collapsed duplicate empty semicolons" \
  -E 's/;[[:space:]]*;/;/g'

# Rule 0e (v2): text-slice-lowering (`ident[a..b]` -> `text_slice(ident, a, b)`)
apply_sed_rule "text-slice-lowering" "Lowered slice syntax ident[a..b] to text_slice(ident, a, b)" \
  -E 's/\b([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*\[[[:space:]]*([^]".]+)[[:space:]]*\.\.[[:space:]]*([^]".]+)[[:space:]]*\]/text_slice(\1, \2, \3)/g'

# Rule 1a: strip visibility/export prefixes before fn/function/def
apply_sed_rule "visibility-prefix" "Removed export/pub/public/private prefix before function declaration" \
  -E 's/^([[:space:]]*)(export|pub|public|private)[[:space:]]+(fn|function|def)[[:space:]]+/\1\3 /'

# Rule 1b: function/def keyword alias -> fn
apply_sed_rule "keyword-alias" "Replaced function/def keyword with fn" \
  -E 's/^([[:space:]]*)(function|def)[[:space:]]+([A-Za-z_][A-Za-z0-9_]*[[:space:]]*\()/\1fn \3/'

# Rule 2a: strict equality === / !== -> == / !=
apply_sed_rule "operator-alias" "Normalized strict equality ===/!== to ==/!=" \
  -E 's/===/==/g; s/!==/!=/g'

# Rule 2b: Python boolean keywords and/or/not -> &&/||/!
apply_sed_rule "boolean-keyword" "Normalized Python boolean keywords (and/or/not) to &&/||/!" \
  -E 's/([[:space:]\)])and([[:space:]\(])/\1\&\&\2/g; s/([[:space:]\)])or([[:space:]\(])/\1||\2/g; s/([[:space:]\(=:?&|,])not[[:space:]]+([A-Za-z_\(])/\1!\2/g'

# Rule 3: canonical type aliases in `: <type>` and `-> <type>` slots
apply_sed_rule "type-alias" "Normalized JS/Python/TS type aliases to canonical GS types" \
  -E '
    s/(:|->)([[:space:]]*)(string|str|String)\b/\1\2text/g;
    s/(:|->)([[:space:]]*)(number|integer|Integer|i64|i32|u64|u32|bigint|BigInt)\b/\1\2int/g;
    s/(:|->)([[:space:]]*)(boolean|Boolean)\b/\1\2bool/g;
    s/(:|->)([[:space:]]*)int\[\]/\1\2ints/g;
    s/(:|->)([[:space:]]*)(ints_list|array|list)\b/\1\2ints/g
  '

# Rule 4: header arrow `fn name(...) => expr` -> `= expr`
apply_sed_rule "header-arrow" "Replaced => with = in fn declaration header" \
  -E 's/(fn[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\([^)]*\)[^;=]*)=>/\1=/'

# Rule 5b (v2): pure-block-to-let for pure single-assignment + return blocks.
# Strictly rejects imperative keywords (for, while, switch, try, throw, var).
if ! grep -Eq '\b(for|while|switch|try|throw|var)\b' "$CUR_FILE"; then
  # Single-line: `fn f(...) [=] { let|const x = e1; return e2; }` -> `fn f(...) = let x = e1 in e2;`
  apply_sed_rule "pure-block-to-let" "Converted pure single-assignment block to GS let..in expression" \
    -E '
      s/^(fn[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\([^)]*\)[[:space:]]*->[[:space:]]*[A-Za-z_][A-Za-z0-9_(),[:space:]]*)[[:space:]]*=?[[:space:]]*\{[[:space:]]*(let|const)[[:space:]]+([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=[[:space:]]*([^;]+);[[:space:]]*return[[:space:]]+([^};]+);?[[:space:]]*\};?/\1 = let \3 = \4 in \5;/;
      s/^(fn[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\([^)]*\))[[:space:]]*=?[[:space:]]*\{[[:space:]]*(let|const)[[:space:]]+([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=[[:space:]]*([^;]+);[[:space:]]*return[[:space:]]+([^};]+);?[[:space:]]*\};?/\1 = let \3 = \4 in \5;/;
      s/^(fn[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\([^)]*\)[[:space:]]*->[[:space:]]*[A-Za-z_][A-Za-z0-9_(),[:space:]]*)[[:space:]]*=?[[:space:]]*\{[[:space:]]*return[[:space:]]+([^};]+);?[[:space:]]*\};?/\1 = \2;/;
      s/^(fn[[:space:]]+[A-Za-z_][A-Za-z0-9_]*[[:space:]]*\([^)]*\))[[:space:]]*=?[[:space:]]*\{[[:space:]]*return[[:space:]]+([^};]+);?[[:space:]]*\};?/\1 = \2;/
    '
fi

# Rule 5: remove `return` right after `=`
apply_sed_rule "remove-return" "Removed return keyword from pure GS expression body" \
  -E 's/(=[[:space:]]*)return[[:space:]]+/\1/g'

# Rule 6a (v2): brace-if-to-ternary
# Strictly rejects imperative keywords (for, while, switch, try, throw, var).
if ! grep -Eq '\b(for|while|switch|try|throw|var)\b' "$CUR_FILE"; then
  apply_sed_rule "brace-if-to-ternary" "Converted brace-delimited if/else to GS ternary" \
    -E '
      s/\bif[[:space:]]*(\([^)]+\))[[:space:]]*\{[[:space:]]*return[[:space:]]+([^};]+);?[[:space:]]*\}[[:space:]]*else[[:space:]]*\{[[:space:]]*return[[:space:]]+([^};]+);?[[:space:]]*\}/\1 ? \2 : \3/g;
      s/\bif[[:space:]]*(\([^)]+\))[[:space:]]*\{[[:space:]]*([^};]+);?[[:space:]]*\}[[:space:]]*else[[:space:]]*\{[[:space:]]*([^};]+);?[[:space:]]*\}/\1 ? \2 : \3/g
    '
fi

# Rule 6b (v2): if-to-ternary for single-expression `if (cond) thenExpr else elseExpr;`
if ! grep -Eq '\b(for|while|switch|try|throw|var)\b' "$CUR_FILE"; then
  apply_sed_rule "if-to-ternary" "Converted single-expression if/else to GS ternary" \
    -E 's/\bif[[:space:]]*(\([^)]+\))[[:space:]]+([^{};]+)[[:space:]]+else[[:space:]]+([^{};]+)[[:space:]]*;/\1 ? \2 : \3;/g'
fi

# Clean trailing whitespace before `;`, `=`, or end of line introduced by substitutions
sed -E 's/[[:space:]]{2,}=/ =/g; s/[[:space:]]+;/;/g; s/[[:space:]]+$//' "$CUR_FILE" > "$NEXT_FILE"
if ! cmp -s "$CUR_FILE" "$NEXT_FILE"; then
  cp "$NEXT_FILE" "$CUR_FILE"
fi

# 3. Collect structured idiom diagnostics (ported from IDIOM_HINTS in src/native-diagnostics.mjs)
DIAG_JSON=""
DIAG_COUNT=0
add_diag() {
  _sym="$1"
  _hint="$2"
  DIAG_COUNT=$((DIAG_COUNT + 1))
  _entry="{\"code\":\"idiom_hint\",\"symbol\":\"$_sym\",\"hint\":\"$_hint\"}"
  if [ -n "$DIAG_JSON" ]; then
    DIAG_JSON="${DIAG_JSON},${_entry}"
  else
    DIAG_JSON="$_entry"
  fi
}

check_idiom() {
  _sym="$1"
  _hint="$2"
  if grep -Eq "(^|[^A-Za-z0-9_])${_sym}[[:space:]]*\(" "$CUR_FILE"; then
    add_diag "$_sym" "$_hint"
  fi
}

check_idiom "len" "Use text_len(s), ints_len(xs), or seq_len(xs)."
check_idiom "length" "Use text_len(s), ints_len(xs), or seq_len(xs)."
check_idiom "size" "Use text_len(s), ints_len(xs), or seq_len(xs)."
check_idiom "charAt" "Use text_at(s, i)."
check_idiom "charCodeAt" "Use text_at(s, i)."
check_idiom "substr" "Use text_slice(s, start, end)."
check_idiom "substring" "Use text_slice(s, start, end)."
check_idiom "slice" "Use text_slice(s, start, end)."
check_idiom "concat" "Use text_concat, ints_concat, or seq_concat."
check_idiom "reduce" "Use fold(step, xs, seed) or iterate(step, count, seed)."
check_idiom "abs" "Use conditional expression: x < 0 ? -x : x."
check_idiom "min" "Use conditional expression: a < b ? a : b."
check_idiom "max" "Use conditional expression: a > b ? a : b."

CHANGED=false
if ! cmp -s "$IN_FILE" "$CUR_FILE"; then
  CHANGED=true
fi

# JSON-escape normalized source using pure POSIX sed
json_escape_file() {
  sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' "$1" | while IFS= read -r _line || [ -n "$_line" ]; do
    printf '%s\\n' "$_line"
  done
}

if [ "$JSON_MODE" -eq 1 ]; then
  ESC_SRC="$(json_escape_file "$CUR_FILE")"
  printf '{"ok":true,"kernel":"gs-native-authoring-v2","zero_libc":%s,"node_used":false,"python_used":false,"repair_mode":%s,"kernel_elf_bytes":%s,"kernel_signal":%s,"changed":%s,"fixes_count":%s,"fixes":[%s],"diagnostics_count":%s,"diagnostics":[%s],"source":"%s"}\n' \
    "$ZERO_LIBC" \
    "$([ "$REPAIR_MODE" -eq 1 ] && printf true || printf false)" \
    "$KERNEL_ELF_BYTES" \
    "$KERNEL_SIGNAL" \
    "$CHANGED" \
    "$FIXES_COUNT" \
    "$FIXES_JSON" \
    "$DIAG_COUNT" \
    "$DIAG_JSON" \
    "$ESC_SRC"
else
  cat "$CUR_FILE"
fi

if [ "$CHECK_MODE" -eq 1 ]; then
  if [ "$CHANGED" = "true" ] || [ "$DIAG_COUNT" -gt 0 ]; then
    exit 1
  fi
fi
exit 0
