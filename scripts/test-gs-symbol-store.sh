#!/bin/sh
# Pure-POSIX smoke test for gs-query.sh and gs-patch.sh symbol-store editing
# (0 Node, 0 Python, 0 awk, 0 perl, 0 ruby, 0 libc)
set -eu

REPO_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
GS_CLI="$REPO_ROOT/scripts/gs"
MYVPN="$REPO_ROOT/apps/pure-gs/myvpn/main.gs"

TMPDIR_T="$(mktemp -d "${TMPDIR:-/tmp}/gs-symbol-store-test.XXXXXX")"
trap 'rm -rf "$TMPDIR_T"' EXIT HUP INT TERM

# 1. gs-query smoke on real apps/pure-gs/myvpn/main.gs
Q_STATS="$("$GS_CLI" query "$MYVPN" mvpn_v326_pick --stats)"
case "$Q_STATS" in
  "GS_QUERY=PASS "*"savings_pct="*) ;;
  *) echo "FAIL: unexpected gs-query stats: $Q_STATS" >&2; exit 1 ;;
esac
echo "$Q_STATS"

# 2. gs-query dep signature extraction on mvpn_v326_rm_disp (calls mvpn_v326_fc_q16, mvpn_v326_rm_hi, mvpn_v326_rm_lo)
Q_FULL="$("$GS_CLI" query "$MYVPN" mvpn_v326_rm_disp)"
case "$Q_FULL" in
  *"// DEPS_SIGNATURES"*"fn mvpn_v326_rm_hi("*"// TARGET_START"*"fn mvpn_v326_rm_disp("*"// TARGET_END"*) ;;
  *) echo "FAIL: gs-query missing expected dep signature or markers" >&2; exit 1 ;;
esac

# 3. gs-query on tender/main.gs ensures signature extraction
TENDER="$REPO_ROOT/apps/pure-gs/tender/main.gs"
Q_TENDER="$("$GS_CLI" query "$TENDER" ts_acceptance_docs --stats)"
case "$Q_TENDER" in
  "GS_QUERY=PASS "*"savings_pct="*) ;;
  *) echo "FAIL: unexpected tender stats: $Q_TENDER" >&2; exit 1 ;;
esac
echo "$Q_TENDER"

# 4. gs-patch round-trip on temp copy of myvpn/main.gs (must be bit-exact SHA-256)
WORK="$TMPDIR_T/myvpn_copy.gs"
REPL="$TMPDIR_T/repl.gs"
cp "$MYVPN" "$WORK"
SHA_ORIG="$(sha256sum "$WORK" | cut -d' ' -f1)"

"$GS_CLI" query "$WORK" mvpn_v326_dpd_s --raw > "$REPL"

# 4a. Dry-run must not mutate file
DRY_OUT="$("$GS_CLI" patch "$WORK" mvpn_v326_dpd_s "$REPL" --dry-run)"
case "$DRY_OUT" in
  "GS_PATCH=DRY_RUN "*) ;;
  *) echo "FAIL: unexpected dry-run output: $DRY_OUT" >&2; exit 1 ;;
esac

# 4b. Identity round-trip must produce identical SHA-256
RT_OUT="$("$GS_CLI" patch "$WORK" mvpn_v326_dpd_s "$REPL")"
SHA_RT="$(sha256sum "$WORK" | cut -d' ' -f1)"
[ "$SHA_ORIG" = "$SHA_RT" ] || { echo "FAIL: round-trip SHA mismatch $SHA_ORIG != $SHA_RT" >&2; exit 1; }
echo "$RT_OUT"

# 4c. Real mutation + --backup + stdin '-' patch
sed 's/60/90/' "$REPL" > "$TMPDIR_T/repl_mod.gs"
"$GS_CLI" patch "$WORK" mvpn_v326_dpd_s - --backup < "$TMPDIR_T/repl_mod.gs" >/dev/null
[ -f "${WORK}.bak" ] || { echo "FAIL: --backup did not create ${WORK}.bak" >&2; exit 1; }
SHA_MOD="$(sha256sum "$WORK" | cut -d' ' -f1)"
[ "$SHA_MOD" != "$SHA_ORIG" ] || { echo "FAIL: mutation did not change SHA" >&2; exit 1; }

# Restore original via gs-patch and confirm exact SHA-256 recovery
"$GS_CLI" patch "$WORK" mvpn_v326_dpd_s "$REPL" >/dev/null
SHA_RESTORED="$(sha256sum "$WORK" | cut -d' ' -f1)"
[ "$SHA_RESTORED" = "$SHA_ORIG" ] || { echo "FAIL: restore SHA mismatch $SHA_RESTORED != $SHA_ORIG" >&2; exit 1; }

# 5. Negative tests
if "$GS_CLI" query "$WORK" nonexistent_symbol_xyz >/dev/null 2>&1; then
  echo "FAIL: gs-query accepted nonexistent symbol" >&2
  exit 1
fi
printf 'fn mvpn_v326_dpd_s(d:int) -> int = d\n' > "$TMPDIR_T/bad_repl.gs"
if "$GS_CLI" patch "$WORK" mvpn_v326_dpd_s "$TMPDIR_T/bad_repl.gs" >/dev/null 2>&1; then
  echo "FAIL: gs-patch accepted unterminated replacement" >&2
  exit 1
fi

echo "GS_SYMBOL_STORE_SMOKE=PASS query=OK deps=OK roundtrip_sha=EXACT mutation=OK backup=OK restore_sha=EXACT neg=2/2"
