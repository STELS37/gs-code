// Pure-GS port of src/mcp-stdio.mjs:10786-10885 (W240)
// verifyNativeRegionMachine coordinate, read, equality, boolean, and flag guards
fn add_coord_decision(dup: int, lo_diff: int, hi_diff: int) -> int =
  dup != 0 ? 0 : ((lo_diff != 0 || hi_diff != 0) ? 2 : 1);

fn lane_kind_action(kind: int) -> int =
  kind == 0 ? 0 : (kind == 1 ? 1 : (kind == 2 ? 2 : (kind == 3 ? 3 : 4)));

fn read_static_fallback(is_lit_int: int, idx_neg: int, idx_val: int, max_count: int) -> int =
  (is_lit_int != 0 && (idx_neg != 0 || idx_val >= max_count)) ? 1 : 0;

fn read_runtime_valid(idx_neg: int, idx_val: int, count: int) -> int =
  (idx_neg == 0 && idx_val < count) ? 1 : 0;

fn equality_decision(kind_eq: int, ptr_eq: int) -> int =
  kind_eq == 0 ? 0 : (ptr_eq != 0 ? 1 : 2);

fn equality_symbolic(cx: int, cy: int, val_nz: int) -> int =
  (cx == cy && (cx == 0 || val_nz != 0)) ? 1 : 0;

fn flag_predicate_kind(has_pred: int, cc: int) -> int =
  has_pred != 0 ? (cc == 148 ? 10 : (cc == 149 ? 11 : 0)) :
  (cc == 148 ? 1 : (cc == 149 ? 2 : (cc == 156 ? 3 :
  (cc == 157 ? 4 : (cc == 158 ? 5 : (cc == 159 ? 6 : 0))))));

fn boolean_norm_kind(is_lit: int, lit_val: int, is_if: int, a_is_1: int, b_is_0: int) -> int =
  is_lit != 0 ? ((lit_val == 0 || lit_val == 1) ? 1 : 0) :
  (is_if != 0 ? ((a_is_1 != 0 && b_is_0 != 0) ? 2 : 3) : 0);

fn region_read_access_ok(ptr_ok: int, kind_eq: int, count_is_var: int, count_eq: int) -> int =
  (ptr_ok != 0 && kind_eq != 0 && count_is_var != 0 && count_eq != 0) ? 1 : 0;

fn region_equal_access_ok(a_ok: int, b_ok: int, ak_eq: int, bk_eq: int, lc_eq: int, rc_eq: int) -> int =
  (a_ok != 0 && b_ok != 0 && ak_eq != 0 && bk_eq != 0 && lc_eq != 0 && rc_eq != 0) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? add_coord_decision(a, b, c) :
  mode == 1 ? lane_kind_action(a) :
  mode == 2 ? read_static_fallback(a, b, c, d) :
  mode == 3 ? read_runtime_valid(a, b, c) :
  mode == 4 ? equality_decision(a, b) :
  mode == 5 ? equality_symbolic(a, b, c) :
  mode == 6 ? flag_predicate_kind(a, b) :
  mode == 7 ? boolean_norm_kind(a, b, c, d, e) :
  mode == 8 ? region_read_access_ok(a, b, c, d) :
  mode == 9 ? region_equal_access_ok(a, b, c, d, e, f) :
  999;
