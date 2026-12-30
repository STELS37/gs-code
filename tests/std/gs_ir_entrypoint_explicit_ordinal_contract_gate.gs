// tests/std/gs_ir_entrypoint_explicit_ordinal_contract_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-ENTRYPOINT-EXPLICIT-ORDINAL-CONTRACT.

/// Return 1 when explicit ordinal selector is within bundle bounds.
fn eb16_5_in_bounds(ord: int, count: int) -> int =
  count <= 0 ? 0 :
  ord < 0 ? 0 :
  ord >= count ? 0 : 1;

/// Return 1 when effective ordered bundle preserves the selected ordinal.
fn eb16_5_preserved(req_ord: int, eff_ord: int) -> int =
  req_ord < 0 ? 0 :
  req_ord != eff_ord ? 0 : 1;

/// Return 1 when implicit fallback is rejected if explicit selector was requested.
fn eb16_5_no_fallback(explicit: int, fell_back: int) -> int =
  explicit == 1 ? (fell_back == 0 ? 1 : 0) : 1;

/// Run all GS-IR-ENTRYPOINT-EXPLICIT-ORDINAL-CONTRACT contract checks.
effect(pure) fn main() -> int =
  eb16_5_in_bounds(2, 5) != 1 ? 1 :
  eb16_5_in_bounds(5, 5) != 0 ? 2 :
  eb16_5_in_bounds(-1, 5) != 0 ? 3 :
  eb16_5_preserved(2, 2) != 1 ? 4 :
  eb16_5_preserved(2, 0) != 0 ? 5 :
  eb16_5_no_fallback(1, 0) != 1 ? 6 :
  eb16_5_no_fallback(1, 1) != 0 ? 7 :
  0;
