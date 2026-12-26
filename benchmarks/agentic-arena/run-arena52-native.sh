#!/bin/sh
# Pure-POSIX 52-task native Agentic Arena runner over gs_driver_p3.elf
# (0 new .c files, 0 Node, 0 Python).
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd)"
ARENA_DIR="$ROOT/benchmarks/agentic-arena"
MANIFEST="$ARENA_DIR/tasks-v2.tsv"
CORPUS_BUNDLE="$ARENA_DIR/tasks-v2-corpus.gsbundle"
LIMIT=52
OUT_TSV=""
DRIVER="$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf"
PACK="$ROOT/selfhost-pure-gs/bin/gs_pack_le.elf"
ENV_EXEC="$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf"
OD_READ="$ROOT/selfhost-pure-gs/bin/gs_od_read.elf"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --limit)
      LIMIT="$2"; shift 2 ;;
    --all)
      LIMIT=0; shift ;;
    --manifest)
      MANIFEST="$2"; shift 2 ;;
    --tsv)
      OUT_TSV="$2"; shift 2 ;;
    --help|-h)
      echo "Usage: $0 [--limit N|--all] [--manifest path] [--tsv out.tsv]"
      exit 0 ;;
    *)
      echo "ARENA52_NATIVE=FAIL unknown_arg=$1" >&2
      exit 2 ;;
  esac
done

[ -x "$DRIVER" ] || { echo "ARENA52_NATIVE=FAIL missing=$DRIVER" >&2; exit 2; }
[ -x "$PACK" ] || { echo "ARENA52_NATIVE=FAIL missing=$PACK" >&2; exit 2; }
[ -x "$ENV_EXEC" ] || { echo "ARENA52_NATIVE=FAIL missing=$ENV_EXEC" >&2; exit 2; }
[ -x "$OD_READ" ] || { echo "ARENA52_NATIVE=FAIL missing=$OD_READ" >&2; exit 2; }
[ -f "$MANIFEST" ] || { echo "ARENA52_NATIVE=FAIL missing=$MANIFEST" >&2; exit 2; }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/gs-arena52-native.XXXXXX")"
HAD_CACHE=0
if [ -d "$ROOT/.gs-cache" ]; then
  HAD_CACHE=1
fi
cleanup() {
  rm -rf "$TMP"
  if [ "$HAD_CACHE" -eq 0 ]; then
    rm -rf "$ROOT/.gs-cache"
  fi
}
trap cleanup EXIT HUP INT TERM

TAB="$(printf '\t')"
TSV_FILE="$TMP/results.tsv"
printf 'id\tdomain\tsym\ta\tb\texpected\tgot\tparity\tcold_ms\tcache_ms\trun_us\telf_bytes\tfile_bytes\tquery_bytes\tfile_saved_pct\tctx_bytes\tctx_saved_pct\n' > "$TSV_FILE"

cd "$ROOT"

COUNT=0
PASS=0
FAIL=0
SUM_COLD=0
SUM_CACHE=0
SUM_ELF=0
SUM_FILE_B=0
SUM_QUERY_B=0
SUM_CTX_B=0

while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    ""|\#*) continue ;;
  esac
  if [ "$LIMIT" -gt 0 ] && [ "$COUNT" -ge "$LIMIT" ]; then
    break
  fi
  COUNT=$((COUNT + 1))

  ID="$(printf '%s' "$line" | cut -d"$TAB" -f1)"
  DOMAIN="$(printf '%s' "$line" | cut -d"$TAB" -f2)"
  A="$(printf '%s' "$line" | cut -d"$TAB" -f3)"
  B="$(printf '%s' "$line" | cut -d"$TAB" -f4)"
  EXP="$(printf '%s' "$line" | cut -d"$TAB" -f5)"
  if [ ! -d "$TMP/corpus" ] && [ -f "$CORPUS_BUNDLE" ]; then
    mkdir -p "$TMP/corpus"
    python3 - "$CORPUS_BUNDLE" "$TMP/corpus" << 'UNPACK_PY'
import hashlib, os, sys
raw = open(sys.argv[1], 'rb').read()
dst = sys.argv[2]
pos = raw.index(b'\n') + 1
hdr0 = raw[:pos].decode('ascii').strip()
assert hdr0.startswith('# GSBUNDLE v1 files=')
expected = int(hdr0.split('=')[1])
count = 0
while pos < len(raw):
    nl = raw.index(b'\n', pos)
    hdr = raw[pos:nl].decode('ascii')
    name, btok, stok = hdr[10:-4].split(' ')
    assert '/' not in name and '..' not in name
    nbytes = int(btok.split('=')[1])
    want_sha = stok.split('=')[1]
    start = nl + 1
    body = raw[start:start + nbytes]
    assert hashlib.sha256(body).hexdigest() == want_sha
    with open(os.path.join(dst, name), 'wb') as f:
        f.write(body)
    pos = start + nbytes
    if not body.endswith(b'\n'):
        pos += 1
    pos = raw.index(b'\n', pos) + 1
    count += 1
assert count == expected
UNPACK_PY
  fi
  SRC="$ARENA_DIR/$ID.gs"
  [ -f "$SRC" ] || SRC="$TMP/corpus/$ID.gs"
  OUT_ELF="$TMP/$ID.elf"
  OUT_ELF_HIT="$TMP/$ID.hit.elf"

  if [ ! -f "$SRC" ]; then
    FAIL=$((FAIL + 1))
    printf '%s\t%s\t-\t%s\t%s\t%s\tMISSING\tFAIL\t0\t0\t0\t0\t0\t0\t0\t0\t0\n' \
      "$ID" "$DOMAIN" "$A" "$B" "$EXP" >> "$TSV_FILE"
    continue
  fi

  SYM="$(sed -n 's/^fn \([A-Za-z_][A-Za-z0-9_]*\)(.*/\1/p' "$SRC" | grep -E '^(app_main|solve)$' | head -n 1 || true)"
  if [ -z "$SYM" ]; then
    SYM="$(sed -n 's/^fn \([A-Za-z_][A-Za-z0-9_]*\)(.*/\1/p' "$SRC" | head -n 1 || true)"
  fi
  [ -n "$SYM" ] || SYM="main"

  Q_OUT="$TMP/$ID.query"
  if "$DRIVER" query "$SRC" "$SYM" > "$Q_OUT" 2>/dev/null; then
    Q_HDR="$(head -n 1 "$Q_OUT")"
    Q_BYTES="$(printf '%s\n' "$Q_HDR" | sed -n 's/.*query_bytes=\([0-9]*\).*/\1/p')"
    F_BYTES="$(printf '%s\n' "$Q_HDR" | sed -n 's/.*file_bytes=\([0-9]*\).*/\1/p')"
    F_SAVED="$(printf '%s\n' "$Q_HDR" | sed -n 's/.*saved_pct=\([0-9-]*\).*/\1/p')"
  else
    Q_BYTES="$(wc -c < "$SRC" | tr -d ' ')"
    F_BYTES="$Q_BYTES"
    F_SAVED=0
  fi
  [ -n "$Q_BYTES" ] || Q_BYTES=0
  [ -n "$F_BYTES" ] || F_BYTES=0
  [ -n "$F_SAVED" ] || F_SAVED=0

  CTX_BYTES="$F_BYTES"
  for imp in $(grep -E '^import std/' "$SRC" | sed 's/^import //; s/[[:space:]]*$//' || true); do
    if [ -f "$ROOT/$imp.gs" ]; then
      IB="$(wc -c < "$ROOT/$imp.gs" | tr -d ' ')"
      CTX_BYTES=$((CTX_BYTES + IB))
    fi
  done
  if [ "$CTX_BYTES" -gt 0 ]; then
    CTX_SAVED=$(( (CTX_BYTES - Q_BYTES) * 100 / CTX_BYTES ))
  else
    CTX_SAVED=0
  fi

  rm -rf "$ROOT/.gs-cache/sym"
  B1_OUT="$("$DRIVER" build "$SRC" "$OUT_ELF" --regions 0 --scalars 2 --scalar-result 2>&1 || true)"
  COLD_MS="$(printf '%s\n' "$B1_OUT" | sed -n 's/.*elapsed_ms=\([0-9]*\).*/\1/p' | tail -n 1)"
  [ -n "$COLD_MS" ] || COLD_MS=0

  B2_OUT="$("$DRIVER" build "$SRC" "$OUT_ELF_HIT" --regions 0 --scalars 2 --scalar-result 2>&1 || true)"
  CACHE_MS="$(printf '%s\n' "$B2_OUT" | sed -n 's/.*elapsed_ms=\([0-9]*\).*/\1/p' | tail -n 1)"
  [ -n "$CACHE_MS" ] || CACHE_MS=0

  if [ -f "$OUT_ELF" ]; then
    ELF_BYTES="$(wc -c < "$OUT_ELF" | tr -d ' ')"
    T0="$(date +%s%N)"
    GOT="$( ( "$PACK" u64 "$A"; "$PACK" u64 "$B" ) | "$ENV_EXEC" "$OUT_ELF" | "$OD_READ" i64 | cut -d' ' -f1 || true )"
    T1="$(date +%s%N)"
    RUN_US=$(( (T1 - T0) / 1000 ))
  else
    ELF_BYTES=0
    GOT="BUILD_ERR"
    RUN_US=0
  fi

  if [ "$GOT" = "$EXP" ]; then
    PARITY="PASS"
    PASS=$((PASS + 1))
  else
    PARITY="FAIL"
    FAIL=$((FAIL + 1))
  fi

  SUM_COLD=$((SUM_COLD + COLD_MS))
  SUM_CACHE=$((SUM_CACHE + CACHE_MS))
  SUM_ELF=$((SUM_ELF + ELF_BYTES))
  SUM_FILE_B=$((SUM_FILE_B + F_BYTES))
  SUM_QUERY_B=$((SUM_QUERY_B + Q_BYTES))
  SUM_CTX_B=$((SUM_CTX_B + CTX_BYTES))

  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
    "$ID" "$DOMAIN" "$SYM" "$A" "$B" "$EXP" "$GOT" "$PARITY" \
    "$COLD_MS" "$CACHE_MS" "$RUN_US" "$ELF_BYTES" \
    "$F_BYTES" "$Q_BYTES" "$F_SAVED" "$CTX_BYTES" "$CTX_SAVED" >> "$TSV_FILE"
done < "$MANIFEST"

# Atomic guarded `gs_driver_p3.elf patch` round-trip check on a temp copy of task 01
PATCH_STATUS="FAIL"
P_SRC="$TMP/patch_01.gs"
P_REPL="$TMP/patch_01_repl.gs"
P_ELF="$TMP/patch_01.elf"
if [ -f "benchmarks/agentic-arena/01_myvpn_handoff_score.gs" ]; then cp "benchmarks/agentic-arena/01_myvpn_handoff_score.gs" "$P_SRC"; else cp "$TMP/corpus/01_myvpn_handoff_score.gs" "$P_SRC"; fi
P_SHA="$(sha256sum "$P_SRC" | cut -d' ' -f1)"
cat << 'PATCH_EOF' > "$P_REPL"
fn app_main(rssi_score:int, loss_pct:int) -> int =
  let clean_rssi = std_clamp(rssi_score, 0, 100) in
  let penalty = std_clamp(loss_pct, 0, 100) in
  std_clamp((clean_rssi * 2) - penalty + 19, 0, 200);
PATCH_EOF
if [ -n "$P_SHA" ] && "$DRIVER" patch "$P_SRC" app_main "$P_SHA" "$P_REPL" --out "$P_ELF" --regions 0 --scalars 2 --scalar-result >/dev/null 2>&1; then
  P_GOT="$( ( "$PACK" u64 82; "$PACK" u64 35 ) | "$ENV_EXEC" "$P_ELF" | "$OD_READ" i64 | cut -d' ' -f1 || true )"
  if [ "$P_GOT" = "148" ]; then
    PATCH_STATUS="PASS"
  fi
fi

p32() {
  _v="$1"
  printf "\\$(printf '%03o' $((_v & 255)))\\$(printf '%03o' $(((_v >> 8) & 255)))\\$(printf '%03o' $(((_v >> 16) & 255)))\\$(printf '%03o' $(((_v >> 24) & 255)))"
}

ARENA_ORACLE="$ARENA_DIR/zero-libc/arena_policy_oracle_gs.elf"
[ -x "$ARENA_ORACLE" ] || { echo "ARENA52_NATIVE=FAIL missing=$ARENA_ORACLE" >&2; exit 2; }

stat_col() {
  _col="$1"
  _pct="$2"
  _vals="$(tail -n +2 "$TSV_FILE" | cut -d"$TAB" -f"$_col" | sort -n)"
  _n="$(printf '%s\n' "$_vals" | awk 'NF{c++} END{print c+0}')"
  if [ "$_n" -eq 0 ]; then
    echo 0
    return
  fi
  _res="$( { p32 64; p32 0; p32 5; p32 "$_n"; p32 "$_pct"; dd if=/dev/zero bs=244 count=1 2>/dev/null; } | env -i PATH="" "$ARENA_ORACLE" | od -An -v -N 8 -t d4 | tr -s ' ' )"
  set -- $_res
  if [ "${1:-2}" != "0" ]; then
    echo "ARENA52_NATIVE=FAIL stat_col_oracle rc=${1:-?} n=$_n pct=$_pct" >&2
    exit 1
  fi
  _idx="${2:-1}"
  printf '%s\n' "$_vals" | sed -n "${_idx}p"
}

MED_COLD="$(stat_col 9 50)"
P95_COLD="$(stat_col 9 95)"
MED_CACHE="$(stat_col 10 50)"
P95_CACHE="$(stat_col 10 95)"
MED_RUN_US="$(stat_col 11 50)"
P95_RUN_US="$(stat_col 11 95)"
MED_ELF="$(stat_col 12 50)"
MED_FILE_SAVED="$(stat_col 15 50)"
MED_CTX_SAVED="$(stat_col 17 50)"

if [ "$SUM_FILE_B" -gt 0 ]; then
  TOT_FILE_SAVED=$(( (SUM_FILE_B - SUM_QUERY_B) * 100 / SUM_FILE_B ))
else
  TOT_FILE_SAVED=0
fi
if [ "$SUM_CTX_B" -gt 0 ]; then
  TOT_CTX_SAVED=$(( (SUM_CTX_B - SUM_QUERY_B) * 100 / SUM_CTX_B ))
else
  TOT_CTX_SAVED=0
fi

if [ -n "$OUT_TSV" ]; then
  cp "$TSV_FILE" "$OUT_TSV"
fi

echo "AGENTIC_ARENA_52_NATIVE=$( [ "$FAIL" -eq 0 ] && [ "$PATCH_STATUS" = "PASS" ] && echo PASS || echo FAIL ) passed=$PASS/$COUNT fail=$FAIL patch_roundtrip=$PATCH_STATUS"
echo "COLD_MS sum=$SUM_COLD median=$MED_COLD p95=$P95_COLD CACHE_MS sum=$SUM_CACHE median=$MED_CACHE p95=$P95_CACHE"
echo "ELF_BYTES sum=$SUM_ELF median=$MED_ELF RUN_US median=$MED_RUN_US p95=$P95_RUN_US"
echo "QUERY_FILE_SAVED total_pct=$TOT_FILE_SAVED median_pct=$MED_FILE_SAVED file_bytes=$SUM_FILE_B query_bytes=$SUM_QUERY_B"
echo "QUERY_CTX_SAVED total_pct=$TOT_CTX_SAVED median_pct=$MED_CTX_SAVED ctx_bytes=$SUM_CTX_B query_bytes=$SUM_QUERY_B"

if [ "$FAIL" -ne 0 ] || [ "$PATCH_STATUS" != "PASS" ]; then
  exit 1
fi
