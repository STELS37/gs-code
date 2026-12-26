fn min2(a: int, b: int) -> int = a < b ? a : b;

fn moment_path_usable(has_path: int, degree: int, shifted: int) -> int =
  has_path == 1 ? (degree == 0 ? 1 : (shifted == 0 ? 1 : 0)) : 0;

fn moment_slice_len(shifted: int, degree: int, total_len: int) -> int =
  shifted == 1 ? min2(degree + 1, total_len) : total_len;

fn moment_persistent_ok(degree: int, is_persistent: int) -> int =
  degree > 0 ? (is_persistent == 1 ? 1 : 0) : 0;

fn moment_record_hit(total_len: int, degree: int) -> int =
  total_len > degree ? 1 : 0;

fn moment_invalidate_inc(degree: int, shifted: int) -> int =
  degree > 0 ? (shifted == 1 ? 1 : 0) : 0;

fn moment_update_cancel_eligible(path_len: int, scalar_len: int) -> int =
  path_len > 1 ? (scalar_len > 0 ? 1 : 0) : 0;

fn moment_lineage_combined(cells: int, remaining_len: int) -> int =
  remaining_len >= cells ? 0 : (cells - remaining_len);

fn moment_cell_skip(same_val: int, degree: int, same_pos: int) -> int =
  same_val == 1 ? (degree == 0 ? 1 : (same_pos == 1 ? 1 : 0)) : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? moment_path_usable(a1, a2, a3) :
  (op == 2 ? moment_slice_len(a1, a2, a3) :
  (op == 3 ? moment_persistent_ok(a1, a2) :
  (op == 4 ? moment_record_hit(a1, a2) :
  (op == 5 ? moment_invalidate_inc(a1, a2) :
  (op == 6 ? moment_update_cancel_eligible(a1, a2) :
  (op == 7 ? moment_lineage_combined(a1, a2) :
  (op == 8 ? moment_cell_skip(a1, a2, a3) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
