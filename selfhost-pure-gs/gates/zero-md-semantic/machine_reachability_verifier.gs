// Pillar 5 Zero-Libc Pure-GS FSM Reachability, Deadlock & Livelock Verifier (5-scalar, split 32+32 bit 8x8 matrix).
// Encodes up to 8 states (0..7); rows 0..3 live in trans_lo, rows 4..7 live in trans_hi.
// Checks 4 formal finite-state machine safety invariants directly in compiled zero-libc ELF64:
//   401: ErrUnreachableState   — some declared state is NOT reachable from initial
//   402: ErrDeadlockState      — some non-terminal state has NO outgoing transition
//   403: ErrTerminalEscape     — some terminal state has an outgoing transition to another state
//   404: ErrNoPathToTerminal   — some non-terminal state has NO path to any terminal state (livelock)
//     0: Ok                    — sound, deadlock-free, livelock-free, fully reachable FSM

enum FsmVerdict {
  Ok = 0,
  ErrUnreachableState = 401,
  ErrDeadlockState = 402,
  ErrTerminalEscape = 403,
  ErrNoPathToTerminal = 404
};

topology FsmVerifier {
  node Closure [effect(pure)];
  node Safety [effect(pure)];
  edge Safety -> Closure;
};

node(Closure)
fn fbmul_row(a_row: int, m_lo: int, m_hi: int) -> int =
  (((a_row & 1) != 0) ? (m_lo & 255) : 0) |
  (((a_row & 2) != 0) ? ((m_lo >> 8) & 255) : 0) |
  (((a_row & 4) != 0) ? ((m_lo >> 16) & 255) : 0) |
  (((a_row & 8) != 0) ? ((m_lo >> 24) & 255) : 0) |
  (((a_row & 16) != 0) ? (m_hi & 255) : 0) |
  (((a_row & 32) != 0) ? ((m_hi >> 8) & 255) : 0) |
  (((a_row & 64) != 0) ? ((m_hi >> 16) & 255) : 0) |
  (((a_row & 128) != 0) ? ((m_hi >> 24) & 255) : 0);

node(Closure)
fn fbstep_lo(m_lo: int, m_hi: int) -> int =
  m_lo |
  fbmul_row(m_lo & 255, m_lo, m_hi) |
  (fbmul_row((m_lo >> 8) & 255, m_lo, m_hi) << 8) |
  (fbmul_row((m_lo >> 16) & 255, m_lo, m_hi) << 16) |
  (fbmul_row((m_lo >> 24) & 255, m_lo, m_hi) << 24);

node(Closure)
fn fbstep_hi(m_lo: int, m_hi: int) -> int =
  m_hi |
  fbmul_row(m_hi & 255, m_lo, m_hi) |
  (fbmul_row((m_hi >> 8) & 255, m_lo, m_hi) << 8) |
  (fbmul_row((m_hi >> 16) & 255, m_lo, m_hi) << 16) |
  (fbmul_row((m_hi >> 24) & 255, m_lo, m_hi) << 24);

node(Closure)
fn row_of(s: int, m_lo: int, m_hi: int) -> int =
  s == 0 ? (m_lo & 255) :
  (s == 1 ? ((m_lo >> 8) & 255) :
  (s == 2 ? ((m_lo >> 16) & 255) :
  (s == 3 ? ((m_lo >> 24) & 255) :
  (s == 4 ? (m_hi & 255) :
  (s == 5 ? ((m_hi >> 8) & 255) :
  (s == 6 ? ((m_hi >> 16) & 255) : ((m_hi >> 24) & 255)))))));

node(Safety)
fn state_ok_deadlock(s: int, state_mask: int, term_mask: int, t_lo: int, t_hi: int) -> int =
  let bit = 1 << s in
  ((state_mask & bit) != 0 && (term_mask & bit) == 0 && row_of(s, t_lo, t_hi) == 0) ? 1 : 0;

node(Safety)
fn state_ok_escape(s: int, state_mask: int, term_mask: int, t_lo: int, t_hi: int) -> int =
  let bit = 1 << s in
  let out = row_of(s, t_lo, t_hi) in
  ((state_mask & bit) != 0 && (term_mask & bit) != 0 && (out & (out ^ bit)) != 0) ? 1 : 0;

node(Safety)
fn state_ok_livelock(s: int, state_mask: int, term_mask: int, r_lo: int, r_hi: int) -> int =
  let bit = 1 << s in
  ((state_mask & bit) != 0 && (term_mask & bit) == 0 && (row_of(s, r_lo, r_hi) & term_mask) == 0) ? 1 : 0;

node(Safety)
fn gs_fsm_verify(
  trans_lo: int,
  trans_hi: int,
  init_state: int,
  term_mask: int,
  state_mask: int
) -> int
  ensures result == 0 || (result >= 401 && result <= 404)
  = let r1_lo = fbstep_lo(trans_lo, trans_hi) in
    let r1_hi = fbstep_hi(trans_lo, trans_hi) in
    let r2_lo = fbstep_lo(r1_lo, r1_hi) in
    let r2_hi = fbstep_hi(r1_lo, r1_hi) in
    let r3_lo = fbstep_lo(r2_lo, r2_hi) in
    let r3_hi = fbstep_hi(r2_lo, r2_hi) in
    let init_bit = 1 << init_state in
    let reach_init = row_of(init_state, r3_lo, r3_hi) | init_bit in
    let unreach = state_mask & (state_mask ^ (state_mask & reach_init)) in
    let deadlock = state_ok_deadlock(0, state_mask, term_mask, trans_lo, trans_hi)
                 | state_ok_deadlock(1, state_mask, term_mask, trans_lo, trans_hi)
                 | state_ok_deadlock(2, state_mask, term_mask, trans_lo, trans_hi)
                 | state_ok_deadlock(3, state_mask, term_mask, trans_lo, trans_hi)
                 | state_ok_deadlock(4, state_mask, term_mask, trans_lo, trans_hi)
                 | state_ok_deadlock(5, state_mask, term_mask, trans_lo, trans_hi)
                 | state_ok_deadlock(6, state_mask, term_mask, trans_lo, trans_hi)
                 | state_ok_deadlock(7, state_mask, term_mask, trans_lo, trans_hi) in
    let escape = state_ok_escape(0, state_mask, term_mask, trans_lo, trans_hi)
               | state_ok_escape(1, state_mask, term_mask, trans_lo, trans_hi)
               | state_ok_escape(2, state_mask, term_mask, trans_lo, trans_hi)
               | state_ok_escape(3, state_mask, term_mask, trans_lo, trans_hi)
               | state_ok_escape(4, state_mask, term_mask, trans_lo, trans_hi)
               | state_ok_escape(5, state_mask, term_mask, trans_lo, trans_hi)
               | state_ok_escape(6, state_mask, term_mask, trans_lo, trans_hi)
               | state_ok_escape(7, state_mask, term_mask, trans_lo, trans_hi) in
    let livelock = (term_mask == 0) ? 0 :
                   (state_ok_livelock(0, state_mask, term_mask, r3_lo, r3_hi)
                  | state_ok_livelock(1, state_mask, term_mask, r3_lo, r3_hi)
                  | state_ok_livelock(2, state_mask, term_mask, r3_lo, r3_hi)
                  | state_ok_livelock(3, state_mask, term_mask, r3_lo, r3_hi)
                  | state_ok_livelock(4, state_mask, term_mask, r3_lo, r3_hi)
                  | state_ok_livelock(5, state_mask, term_mask, r3_lo, r3_hi)
                  | state_ok_livelock(6, state_mask, term_mask, r3_lo, r3_hi)
                  | state_ok_livelock(7, state_mask, term_mask, r3_lo, r3_hi)) in
    unreach != 0 ? 401 :
    (deadlock != 0 ? 402 :
    (escape != 0 ? 403 :
    (livelock != 0 ? 404 : 0)));

// Self-law 1: 3-state linear FSM 0->1->2 (init=0, term={2}) is sound
law fsm_accepts_linear_sound {
  binds: gs_fsm_verify;
  when: trans_lo == 1026 && init_state == 0 && term_mask == 4 && state_mask == 7;
  must: result == FsmVerdict::Ok;
  witness: (1026, 0, 0, 4, 7) => FsmVerdict::Ok;
};

// Self-law 2: orphan state 3 unreachable from init=0 -> 401
law fsm_blocks_unreachable_state {
  binds: gs_fsm_verify;
  when: trans_lo == 1026 && state_mask == 15;
  must: result == FsmVerdict::ErrUnreachableState;
  witness: (1026, 0, 0, 4, 15) => FsmVerdict::ErrUnreachableState;
};

// Self-law 3: livelock cycle 0->1<->2 with terminal 3 unreachable from 1,2 -> 404
law fsm_blocks_livelock {
  binds: gs_fsm_verify;
  when: trans_lo == 132106 && init_state == 0 && term_mask == 8 && state_mask == 15;
  must: result == FsmVerdict::ErrNoPathToTerminal;
  witness: (132106, 0, 0, 8, 15) => FsmVerdict::ErrNoPathToTerminal;
};
