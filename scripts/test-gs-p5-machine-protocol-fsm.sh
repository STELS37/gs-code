#!/usr/bin/env bash
# E2E test for L2317 (GS-P5-MACHINE-PROTOCOL-FSM) per docs/PILLAR5_ZERO_MD_SPEC.md:
#   1) Positive machine LinkLifecycle (init + terminal + on + when) passes --check and lowers
#   2) Positive protocol TunnelHandshake (protocol keyword + initial) passes --check
#   3) Negative unreachable state fails compile-time with ERR_MACHINE_UNREACHABLE_STATE
#   4) Negative deadlock state fails compile-time with ERR_MACHINE_DEADLOCK_STATE
#   5) Negative unknown state fails compile-time with ERR_MACHINE_UNKNOWN_STATE
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
LOWER="$SCRIPT_DIR/gs-semantic-lower.sh"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# (1) Positive machine
cat > "$TMP/pos_machine.gs" << 'GSEOF'
machine LinkLifecycle {
  state Closed, Probing, Active, Failed;
  init Closed;
  terminal Failed;
  transition Closed  -> Probing on start   when relay_ok == 1;
  transition Probing -> Active  on ok      when dpd_missed == 0;
  transition Probing -> Failed  on timeout when dpd_missed >= 3;
  transition Active  -> Probing on flap    when flap_count >= 2;
  transition Active  -> Closed  on close;
}
fn main() -> int = LinkLifecycle::Active;
GSEOF
"$LOWER" --check "$TMP/pos_machine.gs" >/dev/null
"$LOWER" "$TMP/pos_machine.gs" "$TMP/pos_machine.out.gs" >/dev/null
test -s "$TMP/pos_machine.out.gs"

# (2) Positive protocol
cat > "$TMP/pos_protocol.gs" << 'GSEOF'
protocol TunnelHandshake {
  state Idle, Handshaking, Established, Closed;
  initial Idle;
  terminal Closed;
  transition Idle        -> Handshaking on syn;
  transition Handshaking -> Established on ack;
  transition Handshaking -> Closed      when err == 1;
  transition Established -> Closed      on fin;
}
fn proto_ok() -> int = TunnelHandshake::Established;
GSEOF
"$LOWER" --check "$TMP/pos_protocol.gs" >/dev/null

# (3) Negative: unreachable state
cat > "$TMP/neg_unreachable.gs" << 'GSEOF'
machine BadReach {
  state Start, Done, Orphan;
  init Start;
  terminal Done;
  transition Start -> Done on finish;
}
fn bad() -> int = 0;
GSEOF
set +e
U_OUT="$("$LOWER" --check "$TMP/neg_unreachable.gs" 2>&1)"
U_RC=$?
set -e
if [ "$U_RC" -eq 0 ]; then
  echo "FAIL: expected non-zero rc for unreachable state" >&2
  exit 1
fi
echo "$U_OUT" | grep -q 'ERR_MACHINE_UNREACHABLE_STATE'
echo "$U_OUT" | grep -q 'Orphan'

# (4) Negative: deadlock non-terminal state
cat > "$TMP/neg_deadlock.gs" << 'GSEOF'
machine BadDeadlock {
  state Start, Stuck, Done;
  init Start;
  terminal Done;
  transition Start -> Stuck on enter;
  transition Start -> Done  on skip;
}
fn bad() -> int = 0;
GSEOF
set +e
D_OUT="$("$LOWER" --check "$TMP/neg_deadlock.gs" 2>&1)"
D_RC=$?
set -e
if [ "$D_RC" -eq 0 ]; then
  echo "FAIL: expected non-zero rc for deadlock state" >&2
  exit 1
fi
echo "$D_OUT" | grep -q 'ERR_MACHINE_DEADLOCK_STATE'
echo "$D_OUT" | grep -q 'Stuck'

# (5) Negative: unknown state in transition
cat > "$TMP/neg_unknown.gs" << 'GSEOF'
machine BadUnknown {
  state Start, Done;
  init Start;
  terminal Done;
  transition Start -> Ghost on boom;
}
fn bad() -> int = 0;
GSEOF
set +e
K_OUT="$("$LOWER" --check "$TMP/neg_unknown.gs" 2>&1)"
K_RC=$?
set -e
if [ "$K_RC" -eq 0 ]; then
  echo "FAIL: expected non-zero rc for unknown state" >&2
  exit 1
fi
echo "$K_OUT" | grep -q 'ERR_MACHINE_UNKNOWN_STATE'
echo "$K_OUT" | grep -q 'Ghost'

echo "TEST_GS_P5_MACHINE_PROTOCOL_FSM=PASS pos=2/2 neg=3/3 codes=UNREACHABLE,DEADLOCK,UNKNOWN"
