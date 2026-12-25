#!/usr/bin/env bash
# E2E test for L2318 (GS-P5-DETERMINISTIC-REPLAY) per docs/PILLAR5_ZERO_MD_SPEC.md:
#   1) 6-column canonical trace store (trace_id, symbol, input_hex, expected_output_hex, law_set_sha256, elf_sha256)
#   2) --affected <symbol> filters traces strictly for target symbol under env -i PATH=""
#   3) Diverged trace emits canonical VIOLATION replay:<trace_id> expected=<hex> observed=<hex>
#   4) Transactional gs-patch.sh --replay rolls back target byte-for-byte on divergence
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
REPLAY="$SCRIPT_DIR/gs-replay.sh"
PATCH="$SCRIPT_DIR/gs-patch.sh"
ELF="$ROOT/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_machine.elf"
TSV3="$ROOT/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_traces.tsv"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

ELF_SHA="$(sha256sum "$ELF" | awk '{print $1}')"
FIRST_LINE="$(grep -vE '^(#|$)' "$TSV3" | head -n 1)"
IN_HEX="$(printf '%s' "$FIRST_LINE" | awk -F'\t' '{print $1}')"
EXP_HEX="$(printf '%s' "$FIRST_LINE" | awk -F'\t' '{print $2}')"

# Build canonical 6-column trace store (1 matching row + 1 unrelated symbol row with bogus expected hex)
TSV6="$TMP/canonical_traces.tsv"
printf '# trace_id\tsymbol\tinput_hex\texpected_output_hex\tlaw_set_sha256\telf_sha256\n' > "$TSV6"
printf 'tr_001\tmvpn_step\t%s\t%s\t0000000000000000\t%s\n' "$IN_HEX" "$EXP_HEX" "$ELF_SHA" >> "$TSV6"
printf 'tr_other\tother_fn\t%s\tdeadbeef00000000\t0000000000000000\t%s\n' "$IN_HEX" "$ELF_SHA" >> "$TSV6"

# (1) --affected mvpn_step skips tr_other and passes
POS_OUT="$("$REPLAY" "$ELF" "$TSV6" --affected mvpn_step 2>&1)"
echo "$POS_OUT" | grep -q 'GS_REPLAY=PASS total=1 passed=1 failed=0'

# (2) Diverged 6-column trace emits VIOLATION replay:tr_001 expected=... observed=...
TSV6_NEG="$TMP/canonical_neg.tsv"
printf '# trace_id\tsymbol\tinput_hex\texpected_output_hex\tlaw_set_sha256\telf_sha256\n' > "$TSV6_NEG"
printf 'tr_001\tmvpn_step\t%s\tdeadbeef00000000\t0000000000000000\t%s\n' "$IN_HEX" "$ELF_SHA" >> "$TSV6_NEG"

set +e
NEG_OUT="$("$REPLAY" "$ELF" "$TSV6_NEG" --affected mvpn_step 2>&1)"
NEG_RC=$?
set -e
if [ "$NEG_RC" -eq 0 ]; then
  echo "FAIL: expected non-zero rc on diverged trace" >&2
  exit 1
fi
echo "$NEG_OUT" | grep -q 'VIOLATION replay:tr_001 expected=deadbeef00000000 observed='
echo "$NEG_OUT" | grep -q 'FIRST_DIVERGENCE idx=1 label=tr_001'

# (3) Transactional gs-patch.sh --replay rolls back byte-for-byte on diverged trace
TARGET="$TMP/target.gs"
REPL="$TMP/repl.gs"
printf 'fn mvpn_step(x: int) -> int = x + 1;\n' > "$TARGET"
printf 'fn mvpn_step(x: int) -> int = x + 99;\n' > "$REPL"
PRE_SHA="$(sha256sum "$TARGET" | awk '{print $1}')"

set +e
P_OUT="$("$PATCH" "$TARGET" mvpn_step "$REPL" --replay "$ELF" "$TSV6_NEG" 2>&1)"
P_RC=$?
set -e
POST_SHA="$(sha256sum "$TARGET" | awk '{print $1}')"

if [ "$P_RC" -eq 0 ] || [ "$PRE_SHA" != "$POST_SHA" ]; then
  echo "FAIL: gs-patch did not roll back byte-for-byte ($PRE_SHA != $POST_SHA)" >&2
  exit 1
fi
echo "$P_OUT" | grep -q 'VIOLATION replay:tr_001 expected=deadbeef00000000 observed='
echo "$P_OUT" | grep -q 'GS_PATCH=ROLLBACK reason=replay'

echo "TEST_GS_P5_DETERMINISTIC_REPLAY=PASS affected_filter=ok violation_format=ok rollback_byte_exact=ok sha256=$POST_SHA"
