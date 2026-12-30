// ARCH-5a: Unified Continuous Evolution Engine Contract (pure GS, zero-libc)
// Covers all 6 app classes: 0=game, 1=server, 2=office, 3=cli, 4=proxy, 5=systems
// Canonical 7-state lifecycle:
//   0=PROPOSED -> 1=VERIFIED -> 2=ACCEPTED -> 3=MATERIALIZED -> 4=READY -> 5=ACTIVE -> 6=OBSERVED
//   Rollback edges: 5->7 (ROLLED_BACK), 6->7 (ROLLED_BACK)
//   Review-queue reject edge: 1=VERIFIED -> 8=REJECTED
// Enforces: build -> independent exam -> state migrate -> atomic CAS + hash-chain -> instant rollback
// Hot-loop overhead invariant: hot_overhead_ns == 0 (checks strictly at prepare/activate time).

/// Validate a single evolution cycle header against build, exam, migration, CAS, and chain rules.
fn ev_validate_cycle_hdr(app_class:int, build_det:int, exam_rc:int, mig_loss:int, cas_match:int, chain_ok:int) -> int
  = (app_class < 0 || app_class > 5) ? 201 :
    ((build_det != 1) ? 202 :
    ((exam_rc != 0) ? 203 :
    ((mig_loss != 0) ? 204 :
    ((cas_match != 1 || chain_ok != 1) ? 205 : 0))));

/// Validate generation step, hot-path zero overhead, rollback readiness, and flags.
fn ev_validate_cycle_gen(hot_ns:int, prev_gen:int, next_gen:int, rb_ready:int, flags:int) -> int
  = (hot_ns != 0) ? 206 :
    ((prev_gen < 0 || next_gen != (prev_gen + 1)) ? 207 :
    ((rb_ready != 1 || flags < 0) ? 208 : 0));

/// Validate a rollback transition from cur_gen to target_gen under live-pin rules.
fn ev_validate_rollback(app_class:int, target_gen:int, cur_gen:int, pin_live:int, chain_ok:int, hot_ns:int) -> int
  = (app_class < 0 || app_class > 5) ? 201 :
    ((pin_live != 1 || chain_ok != 1) ? 205 :
    ((hot_ns != 0) ? 206 :
    ((target_gen < 0 || target_gen >= cur_gen) ? 207 : 0)));

/// Validate a single transition in the canonical 7-state evolution lifecycle (0..6, rollback 7).
fn ev_state_transition_ok(from_st:int, to_st:int) -> int
  = (from_st < 0 || from_st > 7 || to_st < 0 || to_st > 7) ? 209 :
    ((from_st == 0 && to_st == 1) ||
     (from_st == 1 && to_st == 2) ||
     (from_st == 2 && to_st == 3) ||
     (from_st == 3 && to_st == 4) ||
     (from_st == 4 && to_st == 5) ||
     (from_st == 5 && to_st == 6) ||
     (from_st == 5 && to_st == 7) ||
     (from_st == 6 && to_st == 7)) ? 0 : 209;

/// Validate central control review-queue transition (PROPOSED=0 -> VERIFIED=1 -> ACCEPTED=2 | REJECTED=8).
fn ev_review_transition_ok(from_st:int, to_st:int) -> int
  = (from_st == 0 && to_st == 1) ? 0 :
    (from_st == 1 && to_st == 2) ? 0 :
    (from_st == 1 && to_st == 8) ? 0 : 209;

/// Validate review-queue acceptance preconditions (ARCH-5a edge, lease-scoped, worker roadmap hidden, PQ sig, dedup).
fn ev_review_queue_ok(from_st:int, to_st:int, lease_ok:int, worker_rm_hidden:int, sig_ok:int, dedup_ok:int) -> int
  = ev_review_transition_ok(from_st, to_st) != 0 ? 209 :
    lease_ok != 1 ? 211 :
    worker_rm_hidden != 1 ? 214 :
    sig_ok != 1 ? 215 :
    dedup_ok != 1 ? 216 : 0;

/// Validate that a process generation pin remains valid for the request's lifetime.
fn ev_validate_pin(pinned_gen:int, active_gen:int, pin_refcnt:int, req_gen:int) -> int
  = (pinned_gen >= 0 && pinned_gen <= active_gen && pin_refcnt >= 1 && req_gen == pinned_gen) ? 0 : 210;

/// Validate single-publisher lock, fsync durability barrier, and OCC preconditions.
fn ev_validate_publish_occ(expect_gen:int, cur_gen:int, expect_sym_ver:int, cur_sym_ver:int, lock_held:int, fsync_ok:int) -> int
  = (lock_held != 1) ? 211 :
    ((fsync_ok != 1) ? 212 :
    ((expect_gen != cur_gen || expect_sym_ver != cur_sym_ver) ? 213 : 0));

/// Verify evolution contract behavior across supported application classes.
fn ev_selftest_classes() -> int
  = (((ev_validate_cycle_hdr(0, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(0, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 0 ||
     ((ev_validate_cycle_hdr(1, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(1, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 0 ||
     ((ev_validate_cycle_hdr(2, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(2, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 0 ||
     ((ev_validate_cycle_hdr(3, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(3, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 0 ||
     ((ev_validate_cycle_hdr(4, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(4, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 0 ||
     ((ev_validate_cycle_hdr(5, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(5, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 0) ? 10 : 0;

/// Verify fail-closed rejection guards in the evolution contract.
fn ev_selftest_guards() -> int
  = (((ev_validate_cycle_hdr(6, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(6, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 201 ||
     ((ev_validate_cycle_hdr(0, 0, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(0, 0, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 202 ||
     ((ev_validate_cycle_hdr(1, 1, 1, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(1, 1, 1, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 203 ||
     ((ev_validate_cycle_hdr(2, 1, 0, 1, 1, 1) != 0) ? ev_validate_cycle_hdr(2, 1, 0, 1, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 204 ||
     ((ev_validate_cycle_hdr(3, 1, 0, 0, 0, 1) != 0) ? ev_validate_cycle_hdr(3, 1, 0, 0, 0, 1) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 205 ||
     ((ev_validate_cycle_hdr(4, 1, 0, 0, 1, 0) != 0) ? ev_validate_cycle_hdr(4, 1, 0, 0, 1, 0) : ev_validate_cycle_gen(0, 1, 2, 1, 0)) != 205 ||
     ((ev_validate_cycle_hdr(0, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(0, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(5, 1, 2, 1, 0)) != 206 ||
     ((ev_validate_cycle_hdr(5, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(5, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 2, 2, 1, 0)) != 207 ||
     ((ev_validate_cycle_hdr(5, 1, 0, 0, 1, 1) != 0) ? ev_validate_cycle_hdr(5, 1, 0, 0, 1, 1) : ev_validate_cycle_gen(0, 1, 2, 0, 0)) != 208 ||
     ev_validate_rollback(0, 1, 2, 1, 1, 0) != 0 ||
     ev_validate_rollback(0, 2, 2, 1, 1, 0) != 207 ||
     ev_validate_rollback(1, 1, 2, 0, 1, 0) != 205 ||
     ev_validate_rollback(4, 1, 2, 1, 0, 0) != 205 ||
     ev_validate_rollback(0, 1, 2, 1, 1, 1) != 206) ? 10 : 0;

/// Verify canonical 7-state lifecycle, generation pinning, and single-publisher OCC rules.
fn ev_selftest_lifecycle() -> int
  = (ev_state_transition_ok(0, 1) != 0 ||
     ev_state_transition_ok(1, 2) != 0 ||
     ev_state_transition_ok(2, 3) != 0 ||
     ev_state_transition_ok(3, 4) != 0 ||
     ev_state_transition_ok(4, 5) != 0 ||
     ev_state_transition_ok(5, 6) != 0 ||
     ev_state_transition_ok(5, 7) != 0 ||
     ev_state_transition_ok(6, 7) != 0 ||
     ev_state_transition_ok(0, 5) != 209 ||
     ev_state_transition_ok(1, 4) != 209 ||
     ev_state_transition_ok(6, 5) != 209 ||
     ev_state_transition_ok(7, 5) != 209 ||
     ev_state_transition_ok(-1, 0) != 209 ||
     ev_validate_pin(1, 3, 1, 1) != 0 ||
     ev_validate_pin(3, 2, 1, 3) != 210 ||
     ev_validate_pin(1, 3, 0, 1) != 210 ||
     ev_validate_pin(1, 3, 1, 2) != 210 ||
     ev_validate_publish_occ(2, 2, 5, 5, 1, 1) != 0 ||
     ev_validate_publish_occ(2, 2, 5, 5, 0, 1) != 211 ||
     ev_validate_publish_occ(2, 2, 5, 5, 1, 0) != 212 ||
     ev_validate_publish_occ(1, 2, 5, 5, 1, 1) != 213 ||
     ev_validate_publish_occ(2, 2, 4, 5, 1, 1) != 213) ? 10 : 0;

/// Verify central control review-queue transitions and fail-closed preconditions.
fn ev_selftest_review_queue() -> int
  = ev_review_queue_ok(0, 1, 1, 1, 1, 1) != 0 ? 12 :
    ev_review_queue_ok(1, 2, 1, 1, 1, 1) != 0 ? 13 :
    ev_review_queue_ok(1, 8, 1, 1, 1, 1) != 0 ? 14 :
    ev_review_queue_ok(0, 2, 1, 1, 1, 1) != 209 ? 15 :
    ev_review_queue_ok(8, 2, 1, 1, 1, 1) != 209 ? 16 :
    ev_review_queue_ok(1, 2, 0, 1, 1, 1) != 211 ? 17 :
    ev_review_queue_ok(1, 2, 1, 0, 1, 1) != 214 ? 18 :
    ev_review_queue_ok(1, 2, 1, 1, 0, 1) != 215 ? 19 :
    ev_review_queue_ok(1, 2, 1, 1, 1, 0) != 216 ? 20 : 0;

/// Dispatch evolution contract evaluation mode with numeric arguments.
fn evolve_contract_eval(mode:int, a0:int, a1:int, a2:int, a3:int, a4:int) -> int
  = (mode == 0) ? ((ev_selftest_classes() != 0 || ev_selftest_guards() != 0 || ev_selftest_lifecycle() != 0 || ev_selftest_review_queue() != 0) ? 10 : 0) :
    ((mode == 3) ? ev_state_transition_ok(a0, a1) :
    ((mode == 4) ? ev_validate_pin(a0, a1, a2, a3) :
    ((mode == 6) ? ev_review_transition_ok(a0, a1) : (11 + (a4 & 0)))));
