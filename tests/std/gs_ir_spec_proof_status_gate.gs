// tests/std/gs_ir_spec_proof_status_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-SPEC-PROOF-STATUS.

/// Classify proof evidence status: 0=UNPROVEN, 1=PARSED, 2=CHECKED, 3=PROVEN.
fn irsps_effective_status(declared_ok: int, parsed: int, checked: int, proven: int) -> int =
  declared_ok == 0 ? 0 :
  proven != 0 ? (checked != 0 && parsed != 0 ? 3 : 0) :
  checked != 0 ? (parsed != 0 ? 2 : 0) :
  parsed != 0 ? 1 : 0;

/// Reject promotion of false-declared or unchecked contract to PROVEN.
fn irsps_promote_ok(declared_ok: int, proof_auth: int, checked: int) -> int =
  declared_ok != 0 && proof_auth != 0 && checked != 0 ? 1 : 0;

/// Verify typed compilation success alone never grants PROVEN status.
fn irsps_test_no_implicit_proof() -> int =
  irsps_effective_status(1, 1, 1, 0) != 2 ? 1 :
  irsps_effective_status(0, 1, 1, 1) != 0 ? 2 :
  irsps_effective_status(1, 1, 0, 1) != 0 ? 3 :
  irsps_effective_status(1, 0, 1, 1) != 0 ? 4 :
  0;

/// Verify explicit proof authority and verified promotion invariants.
fn irsps_test_explicit_authority() -> int =
  irsps_effective_status(1, 1, 1, 1) != 3 ? 5 :
  irsps_promote_ok(1, 0, 1) != 0 ? 6 :
  irsps_promote_ok(0, 1, 1) != 0 ? 7 :
  irsps_promote_ok(1, 1, 0) != 0 ? 8 :
  irsps_promote_ok(1, 1, 1) != 1 ? 9 :
  0;

/// Run all GS-IR-SPEC-PROOF-STATUS gate checks.
effect(pure)
fn main() -> int =
  let r1 = irsps_test_no_implicit_proof();
  r1 != 0 ? r1 :
  irsps_test_explicit_authority();
