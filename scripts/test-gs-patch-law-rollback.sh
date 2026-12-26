#!/usr/bin/env bash
# E2E test for transactional --law <manifest.law|dir> rollback in scripts/gs-patch.sh
# Proves:
#   (a) valid patch passes gs-law-check.sh and persists on disk
#   (b) violating patch rolls back target file byte-for-byte with VIOLATION law: printed
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd -- "$(_dp="$0"; _dp="${_dp%/}"; case "$_dp" in "") printf '/\n' ;; */*) _dd="${_dp%/*}"; printf '%s\n' "${_dd:-/}" ;; *) printf '.\n' ;; esac)" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
PATCH="$SCRIPT_DIR/gs-patch.sh"
PASS_LAW="$ROOT/selfhost-pure-gs/gates/pillar5-law-gate/fixtures/pass_core.law"
FAIL_LAW="$ROOT/selfhost-pure-gs/gates/pillar5-law-gate/fixtures/fail_law_counterexample.law"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

TARGET="$TMP/sample.gs"
REPL="$TMP/repl.gs"
ORIG_GS='fn policy_route(r: int, dpi: int, loss: int) -> int = 3;'
NEW_GS='fn policy_route(r: int, dpi: int, loss: int) -> int = (r == 0 && dpi == 1 && loss >= 15) ? 3 : 0;'

printf '%s\n' "$ORIG_GS" > "$TARGET"
printf '%s\n' "$NEW_GS" > "$REPL"

# (a) Positive case: valid law manifest -> patch succeeds and persists
"$PATCH" "$TARGET" policy_route "$REPL" --law "$PASS_LAW" > "$TMP/pos.out" 2>&1
_ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *GS_LAW_CHECK=PASS*) _ok=1; break ;; esac; done < "$TMP/pos.out"; [ "$_ok" -eq 1 ]
_ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *"loss >= 15"*) _ok=1; break ;; esac; done < "$TARGET"; [ "$_ok" -eq 1 ]

# (b) Negative case: violating law manifest -> rolls back byte-for-byte with VIOLATION law:
PRE_SHA="$("$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TARGET")"
printf '%s\n' 'fn policy_route(r: int, dpi: int, loss: int) -> int = 0;' > "$REPL"

set +e
"$PATCH" "$TARGET" policy_route "$REPL" --law "$FAIL_LAW" > "$TMP/neg.out" 2>&1
RC=$?
set -e

POST_SHA="$("$ROOT/selfhost-pure-gs/bin/gs_env_exec.elf" "$ROOT/scripts/pure-gs/gs_release_seal.elf" --sha256 "$TARGET")"

if [ "$RC" -eq 0 ]; then
  echo "FAIL: expected non-zero exit code on violating --law manifest" >&2
  exit 1
fi
if [ "$PRE_SHA" != "$POST_SHA" ]; then
  echo "FAIL: target file not rolled back byte-for-byte ($PRE_SHA != $POST_SHA)" >&2
  exit 1
fi
_ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *"VIOLATION law:ru_dpi_bypass_mandatory"*) _ok=1; break ;; esac; done < "$TMP/neg.out"; [ "$_ok" -eq 1 ]
_ok=0; while IFS= read -r _l || [ -n "$_l" ]; do case "$_l" in *"GS_PATCH=ROLLBACK reason=law_manifest"*) _ok=1; break ;; esac; done < "$TMP/neg.out"; [ "$_ok" -eq 1 ]

echo "TEST_GS_PATCH_LAW_ROLLBACK=PASS pos=persisted neg=rollback_byte_exact sha256=$POST_SHA"
