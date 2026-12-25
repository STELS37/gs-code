// Pillar 5 Zero-MD Pure-GS Machine / Protocol FSM Static Verifier
// Spec: docs/PILLAR5_ZERO_MD_SPEC.md section 4 (LinkLifecycle + general <=8-state FSM)
// Zero-libc Region ABI (stdin: i64 count=16 + 16 x i32 LE; stdout: 16 x i32 LE):
//   gs_driver_p3.elf --det-compile p5_fsm_protocol_gate.gs p5_fsm_protocol_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
//
// Input frame words (ints_get(buf, idx, 0)):
//   [0]  state_count     : declared states count (1..8)
//   [1]  init_state      : initial state index (0..state_count-1)
//   [2]  terminal_mask   : bitmask of terminal states (1 << s)
//   [3]  adj_row0        : outgoing transition bitmask from state 0
//   [4]  adj_row1        : outgoing transition bitmask from state 1
//   [5]  adj_row2        : outgoing transition bitmask from state 2
//   [6]  adj_row3        : outgoing transition bitmask from state 3
//   [7]  adj_row4        : outgoing transition bitmask from state 4
//   [8]  adj_row5        : outgoing transition bitmask from state 5
//   [9]  adj_row6        : outgoing transition bitmask from state 6
//   [10] adj_row7        : outgoing transition bitmask from state 7
//   [11] check_edge_src  : optional runtime/static edge src (-1 to skip)
//   [12] check_edge_dst  : optional runtime/static edge dst
//   [13] flags           : bit0=enforce_closed_alphabet (1=reject bits >= state_count)
//
// Output frame words (written in-place via ints_set):
//   [0] verdict          : 0=PASS, else exact violation code
//   [1] rule_id          : 0=OK, 1=config, 2=unknown_state, 3=unreachable, 4=deadlock, 5=illegal_edge
//   [2] reachable_mask   : bitmask of states reachable from init_state
//   [3] unreachable_mask : valid_mask & (valid_mask ^ reachable_mask)
//   [4] deadlock_mask    : non-terminal declared states with out_mask == 0
//   [5] unknown_mask     : states whose adj_row contains bits outside valid_mask
//   [6] checks_passed    : number of static checks passed (5 on full PASS)
//   [7] fsm_magic        : 55006
//
// Violation codes:
//   0    : PASS
//   6001 : ERR_MACHINE_CONFIG_INVALID
//   6002 : ERR_MACHINE_UNKNOWN_STATE
//   6003 : ERR_MACHINE_UNREACHABLE_STATE
//   6004 : ERR_MACHINE_DEADLOCK_STATE
//   6005 : VIOLATION_MACHINE_ILLEGAL_EDGE

fn fsm_step(reach: int, a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  reach |
  ((reach & 1) != 0 ? a0 : 0) |
  ((reach & 2) != 0 ? a1 : 0) |
  ((reach & 4) != 0 ? a2 : 0) |
  ((reach & 8) != 0 ? a3 : 0) |
  ((reach & 16) != 0 ? a4 : 0) |
  ((reach & 32) != 0 ? a5 : 0) |
  ((reach & 64) != 0 ? a6 : 0) |
  ((reach & 128) != 0 ? a7 : 0);

fn fsm_pick_row(s: int, a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  s == 0 ? a0 : (s == 1 ? a1 : (s == 2 ? a2 : (s == 3 ? a3 :
  (s == 4 ? a4 : (s == 5 ? a5 : (s == 6 ? a6 : (s == 7 ? a7 : 0)))))));

fn fsm_dead_bit(s: int, n: int, term_mask: int, row: int) -> int =
  let bit = 1 << s in
  s < n && (term_mask & bit) == 0 && row == 0 ? bit : 0;

fn fsm_unk_bit(s: int, n: int, valid_mask: int, row: int) -> int =
  let bit = 1 << s in
  s < n && (row & (row ^ valid_mask)) != 0 ? bit : 0;

fn p5_fsm_verify_main(buf: ints) -> ints =
  let n = ints_get(buf, 0, 0) in
  let init_s = ints_get(buf, 1, 0) in
  let term_mask = ints_get(buf, 2, 0) in
  let a0 = ints_get(buf, 3, 0) in
  let a1 = ints_get(buf, 4, 0) in
  let a2 = ints_get(buf, 5, 0) in
  let a3 = ints_get(buf, 6, 0) in
  let a4 = ints_get(buf, 7, 0) in
  let a5 = ints_get(buf, 8, 0) in
  let a6 = ints_get(buf, 9, 0) in
  let a7 = ints_get(buf, 10, 0) in
  let edge_src = ints_get(buf, 11, 0) in
  let edge_dst = ints_get(buf, 12, 0) in
  let flags = ints_get(buf, 13, 0) in
  let enforce_alpha = flags & 1 in
  let cfg_err = n < 1 || n > 8 || init_s < 0 || init_s >= n ? 6001 : 0 in
  let valid_mask = cfg_err == 0 ? ((1 << n) - 1) : 0 in
  let r0 = cfg_err == 0 ? (1 << init_s) : 0 in
  let r1 = cfg_err == 0 ? fsm_step(r0, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let r2 = cfg_err == 0 ? fsm_step(r1, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let r3 = cfg_err == 0 ? fsm_step(r2, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let r4 = cfg_err == 0 ? fsm_step(r3, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let r5 = cfg_err == 0 ? fsm_step(r4, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let r6 = cfg_err == 0 ? fsm_step(r5, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let r7 = cfg_err == 0 ? fsm_step(r6, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let reach = r7 & valid_mask in
  let unreach = valid_mask & (valid_mask ^ reach) in
  let dead = cfg_err == 0 ? (
    fsm_dead_bit(0, n, term_mask, a0) |
    fsm_dead_bit(1, n, term_mask, a1) |
    fsm_dead_bit(2, n, term_mask, a2) |
    fsm_dead_bit(3, n, term_mask, a3) |
    fsm_dead_bit(4, n, term_mask, a4) |
    fsm_dead_bit(5, n, term_mask, a5) |
    fsm_dead_bit(6, n, term_mask, a6) |
    fsm_dead_bit(7, n, term_mask, a7)) : 0 in
  let unk = cfg_err == 0 ? (
    fsm_unk_bit(0, n, valid_mask, a0) |
    fsm_unk_bit(1, n, valid_mask, a1) |
    fsm_unk_bit(2, n, valid_mask, a2) |
    fsm_unk_bit(3, n, valid_mask, a3) |
    fsm_unk_bit(4, n, valid_mask, a4) |
    fsm_unk_bit(5, n, valid_mask, a5) |
    fsm_unk_bit(6, n, valid_mask, a6) |
    fsm_unk_bit(7, n, valid_mask, a7)) : 0 in
  let edge_active = edge_src != -1 in
  let edge_oob = cfg_err == 0 && edge_active && (edge_src < 0 || edge_src >= n || edge_dst < 0 || edge_dst >= n) ? 1 : 0 in
  let term_oob = cfg_err == 0 && enforce_alpha == 1 && (term_mask & (term_mask ^ valid_mask)) != 0 ? 1 : 0 in
  let unk_err = cfg_err == 0 && ((enforce_alpha == 1 && (unk != 0 || term_oob != 0)) || edge_oob != 0) ? 6002 : 0 in
  let reach_err = cfg_err == 0 && unreach != 0 ? 6003 : 0 in
  let dead_err = cfg_err == 0 && dead != 0 ? 6004 : 0 in
  let src_row = cfg_err == 0 && edge_active && edge_oob == 0 ? fsm_pick_row(edge_src, a0, a1, a2, a3, a4, a5, a6, a7) : 0 in
  let edge_err = cfg_err == 0 && edge_active && edge_oob == 0 && ((src_row & (1 << edge_dst)) == 0) ? 6005 : 0 in
  let verdict = cfg_err != 0 ? cfg_err :
    (unk_err != 0 ? unk_err :
    (reach_err != 0 ? reach_err :
    (dead_err != 0 ? dead_err :
    (edge_err != 0 ? edge_err : 0)))) in
  let rule_id = cfg_err != 0 ? 1 :
    (unk_err != 0 ? 2 :
    (reach_err != 0 ? 3 :
    (dead_err != 0 ? 4 :
    (edge_err != 0 ? 5 : 0)))) in
  let passed = (cfg_err == 0 ? 1 : 0) + (unk_err == 0 ? 1 : 0) + (reach_err == 0 ? 1 : 0) + (dead_err == 0 ? 1 : 0) + (edge_err == 0 ? 1 : 0) in
  let b0 = ints_set(buf, 0, verdict) in
  let b1 = ints_set(b0, 1, rule_id) in
  let b2 = ints_set(b1, 2, reach) in
  let b3 = ints_set(b2, 3, unreach) in
  let b4 = ints_set(b3, 4, dead) in
  let b5 = ints_set(b4, 5, unk) in
  let b6 = ints_set(b5, 6, passed) in
  ints_set(b6, 7, 55006);
