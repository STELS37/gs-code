#!/usr/bin/env bash
# E2E test for transactional --replay <elf> <traces.tsv> rollback in scripts/gs-patch.sh
# Proves:
#   (a) patch passing myvpn_session_machine.elf + myvpn_session_traces.tsv persists cleanly
#   (b) patch paired with a mutated/failing trace rolls back byte-for-byte with FIRST_DIVERGENCE printed
#   (c) combining --law + --replay works atomically (both pass persists; either fail rolls back)
set -euo pipefail

_has_file() { while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *"$1"*) return 0 ;; esac; done < "$2"; return 1; }

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
PATCH="$SCRIPT_DIR/gs-patch.sh"
ELF="$ROOT/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_machine.elf"
TSV="$ROOT/selfhost-pure-gs/gates/pillar5-machine-replay/myvpn_session_traces.tsv"
PASS_LAW="$ROOT/selfhost-pure-gs/gates/pillar5-law-gate/fixtures/pass_core.law"
FAIL_LAW="$ROOT/selfhost-pure-gs/gates/pillar5-law-gate/fixtures/fail_law_counterexample.law"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

TARGET="$TMP/sample.gs"
REPL="$TMP/repl.gs"
MUT_TSV="$TMP/mutated_traces.tsv"
_tab="$(printf '\t')"
_done=0
: > "$MUT_TSV"
while IFS= read -r _line || [ -n "$_line" ]; do
  if [ "$_done" -eq 0 ] && [ "${_line#\#}" = "$_line" ]; then
    case "$_line" in
      *"$_tab"*"$_tab"*)
        _c1="${_line%%"$_tab"*}"
        _after1="${_line#*"$_tab"}"
        _after2="${_after1#*"$_tab"}"
        printf '%s%sdeadbeef00000000%s%s\n' "$_c1" "$_tab" "$_tab" "$_after2" >> "$MUT_TSV"
        _done=1
        continue
        ;;
    esac
  fi
  printf '%s\n' "$_line" >> "$MUT_TSV"
done < "$TSV"

printf '%s\n' 'fn policy_route(r: int, dpi: int, loss: int) -> int = 3;' > "$TARGET"
printf '%s\n' 'fn policy_route(r: int, dpi: int, loss: int) -> int = (r == 0 && dpi == 1 && loss >= 15) ? 3 : 0;' > "$REPL"

# (a) Positive --replay case: passes and persists on disk
"$PATCH" "$TARGET" policy_route "$REPL" --replay "$ELF" "$TSV" > "$TMP/pos_replay.out" 2>&1
_has_file 'GS_REPLAY=PASS' "$TMP/pos_replay.out"
_has_file 'loss >= 15' "$TARGET"

# (b) Negative --replay case: mutated trace -> rolls back byte-for-byte with FIRST_DIVERGENCE
PRE_SHA="$("$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TARGET")"
printf '%s\n' 'fn policy_route(r: int, dpi: int, loss: int) -> int = 0;' > "$REPL"

set +e
"$PATCH" "$TARGET" policy_route "$REPL" --replay "$ELF" "$MUT_TSV" > "$TMP/neg_replay.out" 2>&1
RC=$?
set -e

POST_SHA="$("$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TARGET")"
if [ "$RC" -eq 0 ]; then
  echo "FAIL: expected non-zero exit code on diverging --replay trace" >&2
  exit 1
fi
if [ "$PRE_SHA" != "$POST_SHA" ]; then
  echo "FAIL: target file not rolled back byte-for-byte on --replay ($PRE_SHA != $POST_SHA)" >&2
  exit 1
fi
_has_file 'FIRST_DIVERGENCE' "$TMP/neg_replay.out"
_has_file 'GS_PATCH=ROLLBACK reason=replay' "$TMP/neg_replay.out"

# (c1) Combined --law (PASS) + --replay (PASS): persists
printf '%s\n' 'fn policy_route(r: int, dpi: int, loss: int) -> int = (r == 0 && dpi == 1 && loss >= 12) ? 3 : 0;' > "$REPL"
"$PATCH" "$TARGET" policy_route "$REPL" --law "$PASS_LAW" --replay "$ELF" "$TSV" > "$TMP/combo_pos.out" 2>&1
_has_file 'GS_LAW_CHECK=PASS' "$TMP/combo_pos.out"
_has_file 'GS_REPLAY=PASS' "$TMP/combo_pos.out"
_has_file 'loss >= 12' "$TARGET"

# (c2) Combined --law (FAIL) + --replay (PASS): rolls back byte-for-byte
COMBO_SHA1="$("$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TARGET")"
printf '%s\n' 'fn policy_route(r: int, dpi: int, loss: int) -> int = 1;' > "$REPL"
set +e
"$PATCH" "$TARGET" policy_route "$REPL" --law "$FAIL_LAW" --replay "$ELF" "$TSV" > "$TMP/combo_law_fail.out" 2>&1
RC_LAW=$?
set -e
COMBO_SHA2="$("$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TARGET")"
if [ "$RC_LAW" -eq 0 ] || [ "$COMBO_SHA1" != "$COMBO_SHA2" ]; then
  echo "FAIL: combo --law fail did not roll back byte-for-byte" >&2
  exit 1
fi
_has_file 'VIOLATION law:ru_dpi_bypass_mandatory' "$TMP/combo_law_fail.out"
_has_file 'GS_PATCH=ROLLBACK reason=law_manifest' "$TMP/combo_law_fail.out"

# (c3) Combined --law (PASS) + --replay (FAIL): rolls back byte-for-byte
set +e
"$PATCH" "$TARGET" policy_route "$REPL" --law "$PASS_LAW" --replay "$ELF" "$MUT_TSV" > "$TMP/combo_replay_fail.out" 2>&1
RC_REP=$?
set -e
COMBO_SHA3="$("$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TARGET")"
if [ "$RC_REP" -eq 0 ] || [ "$COMBO_SHA1" != "$COMBO_SHA3" ]; then
  echo "FAIL: combo --replay fail did not roll back byte-for-byte" >&2
  exit 1
fi
_has_file 'FIRST_DIVERGENCE' "$TMP/combo_replay_fail.out"
_has_file 'GS_PATCH=ROLLBACK reason=replay' "$TMP/combo_replay_fail.out"

echo "TEST_GS_PATCH_REPLAY_ROLLBACK=PASS pos=persisted neg=rollback_byte_exact combo=3/3 sha256=$COMBO_SHA3"
