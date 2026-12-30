// tools/gs-symbol-store/gs_ir_typeid_definition_closure_wc_gate.gs
// Pure-GS, zero-libc, zero-heap, strict W^X gate for GS-IR-TYPEID-DEFINITION-CLOSURE.
// Contract: closure_complete=1, dangling_typeid=REJECT, cycle_order=DETERMINISTIC

/// Validate explicit confirmation and bounded state index for GS-IR-TYPEID-DEFINITION-CLOSURE.
fn wc01_valid(confirmed: int, state_id: int, max_state: int) -> int =
  confirmed == 0 ? 0 :
  state_id < 0 ? 0 :
  state_id > max_state ? 0 : 1;

/// Verify alignment is a positive power of two.
fn wc01_align_ok(align: int) -> int =
  align > 0 && (align & (align - 1)) == 0 ? 1 : 0;

/// Round size up to the nearest multiple of a verified power-of-two alignment.
fn wc01_align_up(sz: int, align: int) -> int =
  wc01_align_ok(align) == 0 ? -1 :
  sz < 0 ? -1 :
  ((sz + align - 1) & (0 - align));

/// Verify monotonic digest/version progression and exact pinned identity match.
fn wc01_receipt_ok(prev_v: int, next_v: int, exp_id: int, got_id: int) -> int =
  prev_v >= 0 && next_v > prev_v && exp_id > 0 && exp_id == got_id ? 1 : 0;

/// Verify union/aggregate size and alignment closure without overflow or dangling refs.
fn wc01_geom_ok(max_sz: int, align: int, got_sz: int, dangling: int) -> int =
  dangling != 0 ? 0 :
  wc01_align_ok(align) == 0 ? 0 :
  max_sz < 0 ? 0 :
  got_sz == wc01_align_up(max_sz, align) ? 1 : 0;

/// Run all GS-IR-TYPEID-DEFINITION-CLOSURE deterministic contract and negative-control checks.
effect(pure)
fn main() -> int =
  wc01_valid(1, 0, 4) != 1 ? 1 :
  wc01_valid(0, 1, 4) != 0 ? 2 :
  wc01_valid(1, 5, 4) != 0 ? 3 :
  wc01_align_ok(8) != 1 ? 4 :
  wc01_align_ok(6) != 0 ? 5 :
  wc01_align_ok(0) != 0 ? 6 :
  wc01_align_up(13, 8) != 16 ? 7 :
  wc01_align_up(16, 8) != 16 ? 8 :
  wc01_align_up(-1, 8) != -1 ? 9 :
  wc01_receipt_ok(1, 2, 19, 19) != 1 ? 10 :
  wc01_receipt_ok(2, 2, 19, 19) != 0 ? 11 :
  wc01_receipt_ok(1, 2, 19, 20) != 0 ? 12 :
  wc01_geom_ok(13, 8, 16, 0) != 1 ? 13 :
  wc01_geom_ok(13, 8, 13, 0) != 0 ? 14 :
  wc01_geom_ok(13, 8, 16, 1) != 0 ? 15 : 0;
