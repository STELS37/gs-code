// tests/std/gs_ir_import_authored_provenance_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-IMPORT-AUTHORED-PROVENANCE.

/// Check authored span bounds against the pinned source file length.
fn eb5_5_span_ok(start_b: int, end_b: int, file_len: int) -> int =
  start_b < 0 ? 0 :
  file_len <= 0 ? 0 :
  end_b >= start_b && end_b <= file_len ? 1 : 0;

/// Require matching source preimage identity for imported provenance.
fn eb5_5_src_ok(authored_src: int, imported_src: int, resolved: int) -> int =
  resolved != 0 && authored_src > 0 && authored_src == imported_src ? 1 : 0;

/// Reject unknown compiler provenance status when strict binding is required.
fn eb5_5_known_ok(status_known: int, strict: int) -> int =
  strict == 0 ? 1 :
  status_known != 0 ? 1 : 0;

/// Run all GS-IR-IMPORT-AUTHORED-PROVENANCE contract checks.
effect(pure) fn main() -> int =
  eb5_5_span_ok(0, 12, 120) != 1 ? 1 :
  eb5_5_span_ok(20, 10, 120) != 0 ? 2 :
  eb5_5_span_ok(0, 121, 120) != 0 ? 3 :
  eb5_5_src_ok(33, 33, 1) != 1 ? 4 :
  eb5_5_src_ok(33, 34, 1) != 0 ? 5 :
  eb5_5_known_ok(0, 1) != 0 ? 6 :
  eb5_5_known_ok(1, 1) != 1 ? 7 :
  0;
