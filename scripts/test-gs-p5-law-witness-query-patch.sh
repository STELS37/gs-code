#!/usr/bin/env bash
# E2E test for L2315 (GS-P5-LAW-WITNESS-QUERY-PATCH):
#   1) gs-query.sh auto-attaches inline law + witness blocks (and excludes unrelated laws)
#   2) gs-query.sh --laws-only / --no-laws flags
#   3) gs-patch.sh auto-verifies inline law + witnesses WITHOUT --law-check flag
#   4) invalid mutation triggers VIOLATION law:<name> and byte-exact rollback from .gs-cache/
#   5) gs-query.sh auto-attaches matching sibling *.law manifest entries
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
QUERY="$SCRIPT_DIR/gs-query.sh"
PATCH="$SCRIPT_DIR/gs-patch.sh"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

TARGET="$TMP/policy.gs"
cat > "$TARGET" << 'GSEOF'
fn policy_route(region: int, dpi: int) -> int =
  region == 1 && dpi == 1 ? 3 : 1;

fn helper_unused(x: int) -> int = x + 1;

law ru_dpi_bypass_mandatory {
  binds: [policy_route];
  when: region == 1 && dpi == 1;
  must: result == 3;
  forbid: result == 1;
  witness: (1, 1) => 3;
  witness: (0, 0) => 1;
}

law unrelated_helper_law {
  binds: [helper_unused];
  when: x == 0;
  must: result == 1;
  witness: (0) => 1;
}
GSEOF

# (1) gs-query.sh auto-attaches ru_dpi_bypass_mandatory (and NOT unrelated_helper_law)
Q_OUT="$("$QUERY" "$TARGET" policy_route 2>&1)"
echo "$Q_OUT" | grep -q '=== attached_laws (symbol=policy_route'
echo "$Q_OUT" | grep -q 'law ru_dpi_bypass_mandatory'
echo "$Q_OUT" | grep -q 'witness: (1, 1) => 3;'
if echo "$Q_OUT" | grep -q 'unrelated_helper_law'; then
  echo "FAIL: gs-query attached unrelated law" >&2
  exit 1
fi

# (2) --laws-only and --no-laws
LO_OUT="$("$QUERY" "$TARGET" policy_route --laws-only 2>&1)"
echo "$LO_OUT" | grep -q 'law ru_dpi_bypass_mandatory'
NL_OUT="$("$QUERY" "$TARGET" policy_route --no-laws 2>&1)"
if echo "$NL_OUT" | grep -q 'attached_laws'; then
  echo "FAIL: --no-laws did not suppress attachment" >&2
  exit 1
fi

# (3) Valid mutation persists cleanly via auto-enabled inline law verification
REPL="$TMP/repl.gs"
cat > "$REPL" << 'GSEOF'
fn policy_route(region: int, dpi: int) -> int =
  region == 1 && dpi == 1 ? 3 : (dpi == 1 ? 2 : 1);
GSEOF

POS_OUT="$("$PATCH" "$TARGET" policy_route "$REPL" 2>&1)"
echo "$POS_OUT" | grep -q 'GS_LAW_VERIFY=PASS'
grep -q 'dpi == 1 ? 2 : 1' "$TARGET"

# (4) Invalid mutation returning wrong value triggers VIOLATION law:<name> + byte-exact rollback
PRE_SHA="$(sha256sum "$TARGET" | awk '{print $1}')"
cat > "$REPL" << 'GSEOF'
fn policy_route(region: int, dpi: int) -> int = 1;
GSEOF

set +e
NEG_OUT="$("$PATCH" "$TARGET" policy_route "$REPL" 2>&1)"
NEG_RC=$?
set -e
POST_SHA="$(sha256sum "$TARGET" | awk '{print $1}')"

if [ "$NEG_RC" -eq 0 ]; then
  echo "FAIL: expected non-zero rc on invalid mutation" >&2
  echo "$NEG_OUT" >&2
  exit 1
fi
if [ "$PRE_SHA" != "$POST_SHA" ]; then
  echo "FAIL: target file not rolled back byte-for-byte ($PRE_SHA != $POST_SHA)" >&2
  exit 1
fi
echo "$NEG_OUT" | grep -q 'VIOLATION law:ru_dpi_bypass_mandatory'
echo "$NEG_OUT" | grep -q 'rollback=BYTE_EXACT'

# (5) Sibling *.law manifest auto-attachment in gs-query.sh
cat > "$TMP/extra.law" << 'LAWEOF'
law policy_route_external: when region == 1; must transport == 3
witness policy_route_external region=1, transport=3 -> pass
LAWEOF
M_OUT="$("$QUERY" "$TARGET" policy_route --laws-only 2>&1)"
echo "$M_OUT" | grep -q 'attached_law_manifest'
echo "$M_OUT" | grep -q 'law policy_route_external'

echo "TEST_GS_P5_LAW_WITNESS_QUERY_PATCH=PASS pos=persisted neg=rollback_byte_exact sha256=$POST_SHA"
