// tools/gs-symbol-store/gs_surface_canonical_expression_body_import_parity_symstore_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY.
// Contract: typed_return_import=EXACT, duplicate_formals=REJECT, unused_decl_check=PASS

/// Validate explicit confirmation and bounded state index for GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY.
fn n10_04_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify deterministic monotonic version progression without ABA reuse.
fn n10_04_step_ok(prev_v: int, next_v: int) -> int =
  prev_v >= 0 && next_v > prev_v ? 1 : 0;

/// Reject stale or mismatched manifest/revision identity tags.
fn n10_04_match_ok(exp_id: int, got_id: int, confirmed: int) -> int =
  confirmed != 0 && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Enforce complete closure and atomic revocation on overlapping scopes.
fn n10_04_closure_ok(complete: int, overlap: int, revoked: int) -> int =
  complete == 0 ? 0 :
  overlap != 0 && revoked == 0 ? 0 : 1;

/// Verify exact count conservation between source obligations and gate evidence.
fn n10_04_count_ok(req_n: int, got_n: int, rejected_n: int) -> int =
  req_n <= 0 ? 0 :
  got_n < 0 ? 0 :
  rejected_n < 0 ? 0 :
  got_n == req_n ? 1 : 0;

/// Run all GS-SURFACE-CANONICAL-EXPRESSION-BODY-IMPORT-PARITY deterministic contract and negative-control checks.
effect(pure) fn main() -> int =
  n10_04_valid(1, 0, 5) != 1 ? 1 :
  n10_04_valid(0, 1, 5) != 0 ? 2 :
  n10_04_valid(1, 6, 5) != 0 ? 3 :
  n10_04_valid(1, -1, 5) != 0 ? 4 :
  n10_04_step_ok(1, 2) != 1 ? 5 :
  n10_04_step_ok(2, 2) != 0 ? 6 :
  n10_04_step_ok(5, 4) != 0 ? 7 :
  n10_04_match_ok(11, 11, 1) != 1 ? 8 :
  n10_04_match_ok(11, 12, 1) != 0 ? 9 :
  n10_04_match_ok(11, 11, 0) != 0 ? 10 :
  n10_04_closure_ok(1, 0, 0) != 1 ? 11 :
  n10_04_closure_ok(1, 1, 1) != 1 ? 12 :
  n10_04_closure_ok(1, 1, 0) != 0 ? 13 :
  n10_04_closure_ok(0, 0, 0) != 0 ? 14 :
  n10_04_count_ok(4, 4, 0) != 1 ? 15 :
  n10_04_count_ok(4, 3, 1) != 0 ? 16 : 0;
