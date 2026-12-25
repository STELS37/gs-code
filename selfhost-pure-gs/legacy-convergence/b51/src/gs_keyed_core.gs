// Pure-GS deterministic core for integration/native-app/keyed.mjs
// Batch 51 (legacy-convergence/b51)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn scenario_count() -> int = 6;

fn native_expected_revision() -> int = 5;

fn is_empty_collection(count:int) -> int =
  count == 0 ? 1 : 0;

fn is_retained_focus(before_id:int, after_id:int, sel_start:int, sel_end:int) -> int =
  (before_id == after_id && sel_start >= 0 && sel_end >= sel_start) ? 1 : 0;

fn is_apply_ok(status:int, expected_rev:int, actual_rev:int) -> int =
  (status == 200 && actual_rev == expected_rev + 1) ? 1 : 0;

fn is_empty_total_valid(count:int, total:int, available:int) -> int =
  (count == 0 && total == 0 && available != 0) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5102 :
  s0 == 1 ? scenario_count() :
  s0 == 2 ? native_expected_revision() :
  s0 == 3 ? is_empty_collection(s1) :
  s0 == 4 ? is_retained_focus(s1, s2, s3, s4) :
  s0 == 5 ? is_apply_ok(s1, s2, s3) :
  s0 == 6 ? is_empty_total_valid(s1, s2, s3) :
  0 - 1;
