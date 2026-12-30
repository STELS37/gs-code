// tests/std/gs_ir_diag_raw_source_coordinate_schema_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-DIAG-RAW-SOURCE-COORDINATE-SCHEMA.

/// Validate raw byte span bounds against total source length.
fn irdrc_span_ok(start_b: int, end_b: int, src_len: int) -> int =
  start_b < 0 ? 0 :
  end_b < start_b ? 0 :
  end_b > src_len ? 0 : 1;

/// Require explicit encoding policy id before accepting diagnostic coords.
fn irdrc_policy_ok(encoding_id: int, policy_confirmed: int) -> int =
  encoding_id > 0 && policy_confirmed != 0 ? 1 : 0;

/// Validate round-trip inverse offset mapping equals original raw byte offset.
fn irdrc_inverse_ok(raw_off: int, mapped_off: int, inverse_off: int) -> int =
  mapped_off < 0 ? 0 :
  raw_off == inverse_off ? 1 : 0;

/// Verify raw byte span bounds and rejection of inverted/overflow spans.
fn irdrc_test_spans() -> int =
  irdrc_span_ok(0, 12, 12) != 1 ? 1 :
  irdrc_span_ok(4, 4, 10) != 1 ? 2 :
  irdrc_span_ok(-1, 5, 10) != 0 ? 3 :
  irdrc_span_ok(8, 3, 10) != 0 ? 4 :
  irdrc_span_ok(2, 11, 10) != 0 ? 5 :
  0;

/// Verify explicit encoding policy and inverse coordinate round-trip.
fn irdrc_test_policy_inverse() -> int =
  irdrc_policy_ok(1, 1) != 1 ? 6 :
  irdrc_policy_ok(0, 1) != 0 ? 7 :
  irdrc_policy_ok(1, 0) != 0 ? 8 :
  irdrc_inverse_ok(17, 15, 17) != 1 ? 9 :
  irdrc_inverse_ok(17, 15, 16) != 0 ? 10 :
  0;

/// Run all GS-IR-DIAG-RAW-SOURCE-COORDINATE-SCHEMA gate checks.
effect(pure) fn main() -> int =
  let r1 = irdrc_test_spans();
  r1 != 0 ? r1 :
  irdrc_test_policy_inverse();
