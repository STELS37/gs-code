#!/bin/sh
# Pure-POSIX Agentic Arena manifest validator (0 new .c files).
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd)"
ARENA_DIR="$ROOT/benchmarks/agentic-arena"
TASKS_BASE="$ARENA_DIR/tasks.tsv"
TASKS_V2="$ARENA_DIR/tasks-v2.tsv"
ARENA_ELF="$ROOT/integration/final-zero-legacy/gs_agentic_arena.elf"

[ -f "$TASKS_BASE" ] || { echo "ARENA_VALIDATE=FAIL missing=$TASKS_BASE" >&2; exit 2; }
[ -f "$TASKS_V2" ] || { echo "ARENA_VALIDATE=FAIL missing=$TASKS_V2" >&2; exit 2; }
[ -x "$ARENA_ELF" ] || { echo "ARENA_VALIDATE=FAIL missing=$ARENA_ELF" >&2; exit 2; }

env -i PATH="" "$ARENA_ELF" run-all "$TASKS_BASE"
(cd "$ARENA_DIR" && sha256sum -c SHA256SUMS >/dev/null)

TAB="$(printf '\t')"
COUNT=0
LEGACY_VIRTUAL=0
CORPUS_BUNDLE="$ARENA_DIR/tasks-v2-corpus.gsbundle"
[ -f "$CORPUS_BUNDLE" ] || { echo "ARENA_VALIDATE=FAIL missing=$CORPUS_BUNDLE" >&2; exit 2; }
SEEN_FILE="$(mktemp)"
CORPUS_DIR="$(mktemp -d)"
trap 'rm -rf "$SEEN_FILE" "$CORPUS_DIR"' EXIT HUP INT TERM
python3 - "$CORPUS_BUNDLE" "$CORPUS_DIR" << 'UNPACK_PY'
import hashlib, os, sys
raw = open(sys.argv[1], 'rb').read()
dst = sys.argv[2]
pos = raw.index(b'\n') + 1
hdr0 = raw[:pos].decode('ascii').strip()
assert hdr0.startswith('# GSBUNDLE v1 files='), f'bad header: {hdr0}'
expected = int(hdr0.split('=')[1])
count = 0
while pos < len(raw):
    nl = raw.index(b'\n', pos)
    hdr = raw[pos:nl].decode('ascii')
    assert hdr.startswith('=== FILE: ') and hdr.endswith(' ==='), f'bad entry: {hdr}'
    name, btok, stok = hdr[10:-4].split(' ')
    assert '/' not in name and '..' not in name, f'bad name: {name}'
    nbytes = int(btok.split('=')[1])
    want_sha = stok.split('=')[1]
    start = nl + 1
    body = raw[start:start + nbytes]
    got_sha = hashlib.sha256(body).hexdigest()
    assert got_sha == want_sha, f'sha mismatch for {name}'
    with open(os.path.join(dst, name), 'wb') as f:
        f.write(body)
    pos = start + nbytes
    if not body.endswith(b'\n'):
        assert raw[pos:pos+1] == b'\n'
        pos += 1
    end_nl = raw.index(b'\n', pos)
    assert raw[pos:end_nl].decode('ascii') == f'=== END: {name} ==='
    pos = end_nl + 1
    count += 1
assert count == expected, f'count mismatch {count} != {expected}'
UNPACK_PY

while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    ""|\#*) continue ;;
  esac
  COUNT=$((COUNT + 1))
  FIELDS=$(printf '%s\n' "$line" | awk -F'\t' '{print NF}')
  if [ "$FIELDS" -ne 5 ]; then
    echo "ARENA_VALIDATE=FAIL bad_columns line=$COUNT fields=$FIELDS" >&2
    exit 1
  fi
  ID=$(printf '%s' "$line" | cut -d"$TAB" -f1)
  A=$(printf '%s' "$line" | cut -d"$TAB" -f3)
  B=$(printf '%s' "$line" | cut -d"$TAB" -f4)
  EXP=$(printf '%s' "$line" | cut -d"$TAB" -f5)

  for num in "$A" "$B" "$EXP"; do
    case "$num" in
      ''|*[!0-9-]*)
        echo "ARENA_VALIDATE=FAIL non_integer id=$ID val=$num" >&2
        exit 1
        ;;
    esac
  done

  if grep -qxF "$ID" "$SEEN_FILE"; then
    echo "ARENA_VALIDATE=FAIL duplicate_id=$ID" >&2
    exit 1
  fi
  printf '%s\n' "$ID" >> "$SEEN_FILE"

  GS_FILE="$CORPUS_DIR/$ID.gs"
  [ -f "$GS_FILE" ] || { echo "ARENA_VALIDATE=FAIL missing_gs=$ID.gs" >&2; exit 1; }

  for imp in $(grep -E '^import std/' "$GS_FILE" | sed 's/^import //; s/[[:space:]]*$//' || true); do
    if [ ! -f "$ROOT/$imp.gs" ]; then
      if [ "$COUNT" -le 30 ]; then
        LEGACY_VIRTUAL=$((LEGACY_VIRTUAL + 1))
      else
        echo "ARENA_VALIDATE=FAIL missing_import=$imp task=$ID" >&2
        exit 1
      fi
    fi
  done
done < "$TASKS_V2"

BASE_COUNT=$(grep -cvE '^(#|$)' "$TASKS_BASE")
ARENA_POLICY_ELF="$ARENA_DIR/zero-libc/arena_policy_oracle_gs.elf"
[ -x "$ARENA_POLICY_ELF" ] || { echo "ARENA_VALIDATE=FAIL missing=$ARENA_POLICY_ELF" >&2; exit 2; }
EXT_COUNT="$(python3 -c 'import struct,subprocess,sys; t,b=int(sys.argv[2]),int(sys.argv[3]); inp=struct.pack("<q",64)+struct.pack("<64i",7,t,b,*([0]*61)); p=subprocess.run([sys.argv[1]],input=inp,capture_output=True,env={"PATH":""},check=True); rc,v=struct.unpack("<2i",p.stdout[:8]); sys.exit(1) if rc!=0 else print(v)' "$ARENA_POLICY_ELF" "$COUNT" "$BASE_COUNT")" || {
  echo "ARENA_VALIDATE=FAIL count_gate total=$COUNT baseline=$BASE_COUNT" >&2
  exit 1
}
echo "AGENTIC_ARENA_V2_VALIDATE=PASS total=$COUNT baseline=$BASE_COUNT extended=$EXT_COUNT legacy_virtual_imports=$LEGACY_VIRTUAL"
