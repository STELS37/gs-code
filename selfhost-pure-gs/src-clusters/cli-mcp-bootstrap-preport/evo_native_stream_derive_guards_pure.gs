fn boundary_mid(lo: int, hi: int) -> int =
  lo < hi ? lo + (hi - lo) / 2 : lo;

fn derive_work_ok(work: int) -> int =
  work <= 64 ? 1 : 0;

fn derive_evidence_admit(ev_value: int, count_only: int) -> int =
  ev_value == 1 ? (count_only == 0 ? 0 : 1) : 1;

fn derive_span_last(has_upper: int, upper: int, end_pos: int) -> int =
  has_upper == 0 ? (end_pos > 0 ? end_pos - 1 : 0) :
  (upper >= end_pos ? (end_pos > 0 ? end_pos - 1 : 0) : upper);

fn derive_span_accept(ev_value: int, at_pos: int, last_pos: int) -> int =
  ev_value == 1 ? (last_pos >= at_pos ? last_pos - at_pos + 1 : 0) : 0;

fn read_moment_ok(is_moment: int, prior_len: int, degree: int) -> int =
  is_moment == 0 ? 1 : (prior_len >= degree + 1 ? 1 : 0);

fn read_guard_action(guarded: int, contains: int, count: int) -> int =
  guarded == 0 ? 1 : (contains == 1 ? 1000 + count : 0);

fn read_moment_slice(prior_len: int, degree: int) -> int =
  prior_len == degree + 1 ? 1 : 2;

fn column_cut_kind(slope: int) -> int =
  slope > 0 ? 1 : (slope < 0 ? 2 : 0);

fn dispatch(op: int, a: int, b: int, c: int) -> int =
  op == 0 ? boundary_mid(a, b) :
  op == 1 ? derive_work_ok(a) :
  op == 2 ? derive_evidence_admit(a, b) :
  op == 3 ? derive_span_last(a, b, c) :
  op == 4 ? derive_span_accept(a, b, c) :
  op == 5 ? read_moment_ok(a, b, c) :
  op == 6 ? read_guard_action(a, b, c) :
  op == 7 ? read_moment_slice(a, b) :
  op == 8 ? column_cut_kind(a) :
  0 - 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op < 0 ? 0 - 1 :
  op > 8 ? 0 - 1 :
  a < 0 ? 0 - 1 :
  b < 0 ? 0 - 1 :
  c < 0 ? 0 - 1 :
  d < 0 ? 0 - 1 :
  e < 0 ? 0 - 1 :
  f < 0 ? 0 - 1 :
  g < 0 ? 0 - 1 :
  dispatch(op, a, b, c);
