// ARCH-5a: Unified Continuous Evolution Engine Contract (pure GS, zero-libc)
// Covers all 6 app classes: 0=game, 1=server, 2=office, 3=cli, 4=proxy, 5=systems
// Enforces: build -> independent exam -> state migrate -> atomic CAS + hash-chain -> instant rollback
// Hot-loop overhead invariant: hot_overhead_ns == 0 (checks strictly at prepare/activate time).

/// Validate a single evolution cycle against build, exam, CAS, chain, and rollback rules.
fn ev_validate_cycle(app_class:int, build_det:int, exam_rc:int, mig_loss:int, cas_match:int, chain_ok:int, hot_ns:int, prev_gen:int, next_gen:int, rb_ready:int, flags:int) -> int
  = (app_class < 0 || app_class > 5) ? 201 :
    ((build_det != 1) ? 202 :
    ((exam_rc != 0) ? 203 :
    ((mig_loss != 0) ? 204 :
    ((cas_match != 1 || chain_ok != 1) ? 205 :
    ((hot_ns != 0) ? 206 :
    ((prev_gen < 0 || next_gen != (prev_gen + 1)) ? 207 :
    ((rb_ready != 1 || flags < 0) ? 208 : 0)))))));

/// Validate a rollback transition from cur_gen to target_gen under live-pin rules.
fn ev_validate_rollback(app_class:int, target_gen:int, cur_gen:int, pin_live:int, chain_ok:int, hot_ns:int) -> int
  = (app_class < 0 || app_class > 5) ? 201 :
    ((pin_live != 1 || chain_ok != 1) ? 205 :
    ((hot_ns != 0) ? 206 :
    ((target_gen < 0 || target_gen >= cur_gen) ? 207 : 0)));

/// Verify evolution contract behavior across supported application classes.
fn ev_selftest_classes() -> int
  = (ev_validate_cycle(0, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 0 ||
     ev_validate_cycle(1, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 0 ||
     ev_validate_cycle(2, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 0 ||
     ev_validate_cycle(3, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 0 ||
     ev_validate_cycle(4, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 0 ||
     ev_validate_cycle(5, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 0) ? 10 : 0;

/// Verify fail-closed rejection guards in the evolution contract.
fn ev_selftest_guards() -> int
  = (ev_validate_cycle(6, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 201 ||
     ev_validate_cycle(0, 0, 0, 0, 1, 1, 0, 1, 2, 1, 0) != 202 ||
     ev_validate_cycle(1, 1, 1, 0, 1, 1, 0, 1, 2, 1, 0) != 203 ||
     ev_validate_cycle(2, 1, 0, 1, 1, 1, 0, 1, 2, 1, 0) != 204 ||
     ev_validate_cycle(3, 1, 0, 0, 0, 1, 0, 1, 2, 1, 0) != 205 ||
     ev_validate_cycle(4, 1, 0, 0, 1, 0, 0, 1, 2, 1, 0) != 205 ||
     ev_validate_cycle(0, 1, 0, 0, 1, 1, 5, 1, 2, 1, 0) != 206 ||
     ev_validate_cycle(5, 1, 0, 0, 1, 1, 0, 2, 2, 1, 0) != 207 ||
     ev_validate_cycle(5, 1, 0, 0, 1, 1, 0, 1, 2, 0, 0) != 208 ||
     ev_validate_rollback(0, 1, 2, 1, 1, 0) != 0 ||
     ev_validate_rollback(0, 2, 2, 1, 1, 0) != 207 ||
     ev_validate_rollback(1, 1, 2, 0, 1, 0) != 205 ||
     ev_validate_rollback(4, 1, 2, 1, 0, 0) != 205 ||
     ev_validate_rollback(0, 1, 2, 1, 1, 1) != 206) ? 10 : 0;

/// Dispatch evolution contract evaluation mode with numeric arguments.
fn evolve_contract_eval(mode:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, a9:int, a10:int) -> int
  = (mode == 0) ? ((ev_selftest_classes() != 0 || ev_selftest_guards() != 0) ? 10 : 0) :
    ((mode == 1) ? ev_validate_cycle(a0, a1, a2, a3, a4, a5, a6, a7, a8, a9, a10) :
    ((mode == 2) ? ev_validate_rollback(a0, a1, a2, a3, a4, a5) : 11));
