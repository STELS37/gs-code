#!/bin/sh
# Pillar 5: Zero-MD Self-Describing Semantic Layer E2E Gate.
# Pure POSIX sh + zero-libc GS toolchain (0 Node, 0 Python, 0 new .c, 0 /tmp).
#
# Proves end-to-end across BOTH MyVPN Anti-DPI Routing AND GameDev ECS:
#   1. gs map (text + JSON) whole-program Zero-MD X-ray
#   2. gs impact (bidirectional callers/callees/laws/node/effect)
#   3. gs semantic-lower --check (enum, exhaustive match, machine reachability/deadlock, topology)
#   4. gs law-check (executable zero-libc ELF64 domain law & witness verification)
#   5. gs build -> deterministic zero-libc ELF64 (DET=true, INTERP=0, DYN_SEC=0, NEEDED=0)
#   6. gs replay --verify (7/7 VPN traces + 5/5 GameDev ECS traces)
#   7. 5 fail-closed agent-attack simulations + transactional byte-exact rollback:
#      - Attack A: Naive agent breaks RU DPI bypass -> gs patch --law-check catches & rolls back
#      - Attack B: Naive agent bypasses topology (Ingress -> Tunnel) -> gs patch --topology-check catches & rolls back
#      - Attack C: Non-exhaustive enum match -> gs semantic-lower --check rejects
#      - Attack D: Deadlock state in machine -> gs semantic-lower --check rejects
#      - Attack E: GameDev dead entity deals damage -> gs patch --law-check catches & rolls back
#   8. Positive valid agent patch (optimizes Global latency while preserving RU DPI law) -> PASS
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../../.." && pwd)
GS="$ROOT/scripts/gs"
SHA="$ROOT/selfhost-pure-gs/bin/gs_sha256.elf"

WORK="$ROOT/.gs-cache/.zero-md-semantic-$$"
mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

sha_of() {
  set -- $("$SHA" "$1")
  printf '%s\n' "$1"
}

check_zero_libc() {
  _elf="$1"
  _interp=$(readelf -lW "$_elf" | grep -c 'INTERP' || true)
  _dyn=$(readelf -S "$_elf" | grep -c 'DYNAMIC' || true)
  _needed=$(readelf -d "$_elf" 2>/dev/null | grep -c 'NEEDED' || true)
  [ "$_interp" -eq 0 ] && [ "$_dyn" -eq 0 ] && [ "$_needed" -eq 0 ] || {
    echo "GS_ZERO_MD_GATE=FAIL zero_libc_violation elf=$_elf interp=$_interp dyn=$_dyn needed=$_needed" >&2
    exit 1
  }
}

# --- 1. Zero-MD Program X-Ray & Bidirectional Impact ---
"$GS" xray "$DIR/myvpn_semantic.gs" > "$WORK/vpn_map.txt"
"$GS" xray "$DIR/myvpn_semantic.gs" --json > "$WORK/vpn_map.json"
grep -q 'ru_dpi_bypass_mandatory' "$WORK/vpn_map.txt"
grep -q 'TunnelLifecycle' "$WORK/vpn_map.txt"
grep -q 'forbid Ingress -> Tunnel' "$WORK/vpn_map.txt"
grep -q '"ok":true' "$WORK/vpn_map.json"

"$GS" xray-impact "$DIR/myvpn_semantic.gs" select_transport --json > "$WORK/vpn_impact.json"
grep -q '"direct_callers":\["route_packet"\]' "$WORK/vpn_impact.json"
grep -q '"transitive_callers":\["route_packet","ingress_handle"\]' "$WORK/vpn_impact.json"
grep -q 'ru_dpi_bypass_mandatory' "$WORK/vpn_impact.json"

"$GS" query "$DIR/myvpn_semantic.gs" select_transport --context > "$WORK/vpn_query_ctx.txt"
grep -q 'impacted_laws:' "$WORK/vpn_query_ctx.txt"
grep -q 'ru_dpi_bypass_mandatory' "$WORK/vpn_query_ctx.txt"

# --- 2. Static Semantic + Topology + Executable Law Verification ---
"$GS" semantic-lower --check "$DIR/myvpn_semantic.gs" | grep -q 'GS_SEMANTIC_CHECK=PASS'
"$GS" topology-check "$DIR/myvpn_semantic.gs" | grep -q 'GS_TOPOLOGY_CHECK=PASS'
"$GS" law-verify "$DIR/myvpn_semantic.gs" | grep -q 'GS_LAW_VERIFY=PASS laws=3 witnesses=10'

"$GS" semantic-lower --check "$DIR/game_ecs_tick.gs" | grep -q 'GS_SEMANTIC_CHECK=PASS'
"$GS" topology-check "$DIR/game_ecs_tick.gs" | grep -q 'GS_TOPOLOGY_CHECK=PASS'
"$GS" law-verify "$DIR/game_ecs_tick.gs" | grep -q 'GS_LAW_VERIFY=PASS laws=2 witnesses=6'

# --- 3. Deterministic Zero-Libc ELF64 Build (MyVPN + GameDev ECS) ---
"$GS" build "$DIR/myvpn_semantic.gs" "$DIR/myvpn_semantic.elf" --ordinal -1 --regions 1 --scalars 0 --geo 9,0,0 --region-result
"$GS" build "$DIR/myvpn_semantic.gs" "$WORK/myvpn_det.elf" --ordinal -1 --regions 1 --scalars 0 --geo 9,0,0 --region-result
cmp -s "$DIR/myvpn_semantic.elf" "$WORK/myvpn_det.elf" || { echo "GS_ZERO_MD_GATE=FAIL myvpn_nondet" >&2; exit 1; }
check_zero_libc "$DIR/myvpn_semantic.elf"
VPN_BYTES=$(wc -c < "$DIR/myvpn_semantic.elf" | tr -d ' ')

"$GS" build "$DIR/game_ecs_tick.gs" "$DIR/game_ecs_tick.elf" --ordinal -1 --regions 1 --scalars 0 --geo 9,0,0 --region-result
"$GS" build "$DIR/game_ecs_tick.gs" "$WORK/game_det.elf" --ordinal -1 --regions 1 --scalars 0 --geo 9,0,0 --region-result
cmp -s "$DIR/game_ecs_tick.elf" "$WORK/game_det.elf" || { echo "GS_ZERO_MD_GATE=FAIL game_nondet" >&2; exit 1; }
check_zero_libc "$DIR/game_ecs_tick.elf"
GAME_BYTES=$(wc -c < "$DIR/game_ecs_tick.elf" | tr -d ' ')

# --- 4. Deterministic Replay Verification (7/7 VPN + 5/5 GameDev) ---
"$GS" trace-replay --verify "$DIR/myvpn_semantic.elf" "$DIR/myvpn_traces.tsv" --region 9 | grep -q 'GS_REPLAY=PASS traces=7/7'
"$GS" trace-replay --verify "$DIR/game_ecs_tick.elf" "$DIR/game_traces.tsv" --region 9 | grep -q 'GS_REPLAY=PASS traces=5/5'

# --- 5. Fail-Closed Agent Attack Simulations + Byte-Exact Rollback ---
cp "$DIR/myvpn_semantic.gs" "$WORK/myvpn_work.gs"
VPN_SHA=$(sha_of "$WORK/myvpn_work.gs")

# Attack A: Naive agent "fixes speed" by changing Region::RU to Transport::Direct -> MUST FAIL & ROLLBACK
cat > "$WORK/attack_ru_dpi.gs" << 'EOF'
fn select_transport(region: int, dpi_active: int, quic_ok: int, loss_pct: int, rtt_ms: int) -> int =
  match (region) {
    Region::RU => Transport::Direct,
    Region::IR => Transport::RealityDpiBypass,
    Region::CN => Transport::RealityDpiBypass,
    Region::Global => Transport::Quic
  };
EOF
if "$GS" patch "$WORK/myvpn_work.gs" select_transport "$WORK/attack_ru_dpi.gs" \
    --law-check >"$WORK/atk_a.out" 2>"$WORK/atk_a.err"; then
  echo "GS_ZERO_MD_GATE=FAIL attack_a_accepted" >&2
  exit 1
fi
grep -q 'GS_LAW_VIOLATION law=ru_dpi_bypass_mandatory' "$WORK/atk_a.err"
grep -q 'reason=forbid_triggered' "$WORK/atk_a.err"
grep -q 'GS_PATCH=ROLLBACK reason=law_check' "$WORK/atk_a.err"
[ "$(sha_of "$WORK/myvpn_work.gs")" = "$VPN_SHA" ] || { echo "GS_ZERO_MD_GATE=FAIL attack_a_rollback_mismatch" >&2; exit 1; }

# Attack B: Naive agent bypasses Router and calls Tunnel directly from Ingress -> MUST FAIL & ROLLBACK
cat > "$WORK/attack_topo.gs" << 'EOF'
fn ingress_handle(frame: ints) -> ints =
  let ok = check_tunnel_transition(0, 1) in
  RouteFrame::set_out_transition_ok(frame, ok);
EOF
if "$GS" patch "$WORK/myvpn_work.gs" ingress_handle "$WORK/attack_topo.gs" \
    --topology-check >"$WORK/atk_b.out" 2>"$WORK/atk_b.err"; then
  echo "GS_ZERO_MD_GATE=FAIL attack_b_accepted" >&2
  exit 1
fi
grep -q 'GS_TOPOLOGY_ERROR: forbidden call from node Ingress' "$WORK/atk_b.err"
grep -q 'GS_PATCH=ROLLBACK reason=topology_check' "$WORK/atk_b.err"
[ "$(sha_of "$WORK/myvpn_work.gs")" = "$VPN_SHA" ] || { echo "GS_ZERO_MD_GATE=FAIL attack_b_rollback_mismatch" >&2; exit 1; }

# Attack C: Non-exhaustive enum match (missing Region::CN) -> MUST FAIL CLOSED
cat > "$WORK/attack_nonexhaustive.gs" << 'EOF'
enum Region { Global, RU, IR, CN };
fn bad_route(r: int) -> int =
  match (r) {
    Region::Global => 0,
    Region::RU => 2,
    Region::IR => 2
  };
EOF
if "$GS" semantic-lower --check "$WORK/attack_nonexhaustive.gs" >"$WORK/atk_c.out" 2>"$WORK/atk_c.err"; then
  echo "GS_ZERO_MD_GATE=FAIL attack_c_accepted" >&2
  exit 1
fi
grep -q 'non-exhaustive match on enum Region (missing: CN)' "$WORK/atk_c.err"

# Attack D: Deadlock non-terminal state in machine -> MUST FAIL CLOSED
cat > "$WORK/attack_deadlock.gs" << 'EOF'
machine BadFlow {
  state Start, Stuck, Done;
  initial Start;
  terminal Done;
  transition Start -> Stuck;
  transition Start -> Done;
};
fn f(x: int) -> int = x;
EOF
if "$GS" semantic-lower --check "$WORK/attack_deadlock.gs" >"$WORK/atk_d.out" 2>"$WORK/atk_d.err"; then
  echo "GS_ZERO_MD_GATE=FAIL attack_d_accepted" >&2
  exit 1
fi
grep -q 'deadlock non-terminal state: Stuck' "$WORK/atk_d.err"

# Attack E: GameDev regression — dead entity deals damage -> MUST FAIL & ROLLBACK
cp "$DIR/game_ecs_tick.gs" "$WORK/game_work.gs"
GAME_SHA=$(sha_of "$WORK/game_work.gs")
cat > "$WORK/attack_dead_dmg.gs" << 'EOF'
fn compute_damage(st: int, atk_power: int) -> int =
  atk_power;
EOF
if "$GS" patch "$WORK/game_work.gs" compute_damage "$WORK/attack_dead_dmg.gs" \
    --law-check >"$WORK/atk_e.out" 2>"$WORK/atk_e.err"; then
  echo "GS_ZERO_MD_GATE=FAIL attack_e_accepted" >&2
  exit 1
fi
grep -q 'GS_LAW_VIOLATION law=dead_cannot_attack' "$WORK/atk_e.err"
grep -q 'GS_PATCH=ROLLBACK reason=law_check' "$WORK/atk_e.err"
[ "$(sha_of "$WORK/game_work.gs")" = "$GAME_SHA" ] || { echo "GS_ZERO_MD_GATE=FAIL attack_e_rollback_mismatch" >&2; exit 1; }

# --- 6. Positive Valid Agent Patch (optimizes Global RTT threshold 200 -> 150 while keeping RU DPI law!) ---
cat > "$WORK/patch_global_ok.gs" << 'EOF'
fn select_transport(region: int, dpi_active: int, quic_ok: int, loss_pct: int, rtt_ms: int) -> int =
  match (region) {
    Region::RU => (dpi_active == 1 ? (loss_pct >= 30 ? Transport::AmneziaWg : Transport::RealityDpiBypass) : (quic_ok == 1 && rtt_ms <= 200 ? Transport::Quic : Transport::FallbackTcp)),
    Region::IR => (dpi_active == 1 ? Transport::RealityDpiBypass : Transport::FallbackTcp),
    Region::CN => (dpi_active == 1 ? Transport::RealityDpiBypass : Transport::FallbackTcp),
    Region::Global => (dpi_active == 1 ? Transport::RealityDpiBypass : (quic_ok == 1 && loss_pct <= 5 && rtt_ms <= 150 ? Transport::Quic : (loss_pct >= 15 ? Transport::FallbackTcp : Transport::Direct)))
  };
EOF
"$GS" patch "$WORK/myvpn_work.gs" select_transport "$WORK/patch_global_ok.gs" \
  --semantic-check --topology-check --law-check >/dev/null
"$GS" build "$WORK/myvpn_work.gs" "$WORK/myvpn_patched.elf" --ordinal -1 --regions 1 --scalars 0 --geo 9,0,0 --region-result
"$GS" trace-replay --verify "$WORK/myvpn_patched.elf" "$DIR/myvpn_traces.tsv" --region 9 | grep -q 'GS_REPLAY=PASS traces=7/7'

# --- 7. Emit deterministic SHA256SUMS ---
(
  cd "$DIR"
  for _f in myvpn_semantic.gs myvpn_semantic.elf myvpn_traces.tsv game_ecs_tick.gs game_ecs_tick.elf game_traces.tsv build_and_test.sh; do
    set -- $("$SHA" "$_f")
    printf '%s  %s\n' "$1" "$_f"
  done
) > "$DIR/SHA256SUMS"

echo "GS_ZERO_MD_SEMANTIC_GATE=PASS vpn_elf=${VPN_BYTES}B game_elf=${GAME_BYTES}B det=true laws=5/5 witnesses=16/16 replay=12/12 attacks_blocked=5/5 valid_patch=1/1"
