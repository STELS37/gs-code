#!/usr/bin/env bash
# Pillar 5 high-volume deterministic replay benchmark & regression gate.
# Replays 200+ trace vectors across MyVpnSession + BillingOrderMachine under env -i PATH="".
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
REPLAY="$ROOT/scripts/gs-replay.sh"

T0_NS=$(date +%s%N)
V1=$("$REPLAY" "$DIR/myvpn_session_machine.elf" "$DIR/myvpn_session_traces_bench.tsv" --json)
V2=$("$REPLAY" "$DIR/billing_order_machine.elf" "$DIR/billing_order_traces.tsv" --json)
T1_NS=$(date +%s%N)
TOTAL_MS=$(( (T1_NS - T0_NS) / 1000000 ))

python3 - "$V1" "$V2" "$TOTAL_MS" << 'PY'
import json, sys
v1, v2, wall_ms = json.loads(sys.argv[1]), json.loads(sys.argv[2]), int(sys.argv[3])
assert v1["status"] == "PASS" and v2["status"] == "PASS", f"FAIL v1={v1} v2={v2}"
total = v1["total"] + v2["total"]
passed = v1["passed"] + v2["passed"]
assert total >= 200 and passed == total, f"total={total} passed={passed}"
print(f"PILLAR5_REPLAY_BENCH=PASS machines=2 total={total} passed={passed} failed=0 myvpn={v1['total']}({v1['latency_ms']}ms) billing={v2['total']}({v2['latency_ms']}ms) wall_ms={wall_ms}")
PY

# Negative mutation check on BillingOrderMachine (double-refund expected 4 instead of -1)
MUT="$(mktemp)"
trap 'rm -f "$MUT"' EXIT
awk -F'\t' 'BEGIN{done=0} !done && $3 ~ /forbid_double_refund/ { $2="0400000000000000"; done=1 } { print }' OFS='\t' "$DIR/billing_order_traces.tsv" > "$MUT"
set +e
NEG_OUT=$("$REPLAY" "$DIR/billing_order_machine.elf" "$MUT")
NEG_RC=$?
set -e
if [[ "$NEG_RC" -eq 0 ]] || ! echo "$NEG_OUT" | grep -q "FIRST_DIVERGENCE.*forbid_double_refund"; then
  echo "PILLAR5_REPLAY_BENCH=FAIL neg_rc=$NEG_RC out=$NEG_OUT" >&2
  exit 1
fi
echo "PILLAR5_NEG_CATCH=PASS target=billing_order_machine label=forbid_double_refund neg_rc=$NEG_RC"
