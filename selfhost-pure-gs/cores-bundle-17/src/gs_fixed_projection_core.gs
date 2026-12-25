// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-fixed-projection.mjs (20,544 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: scalar_select(c_is_lit, c_val, a_id, b_id) -> 0=a, 1=b, 2=symbolic_if
//   mode 1: integer_binary(op, x, y) -> op: 0=add, 1=sub, 2=eq, 3=lt, 4=gt, 5=gte, 6=lte
//   mode 2: both_eval(a_lit, a_val, b_lit, b_val) -> 0=false, 1=true, 2=a_sym, 3=b_sym, 4=and_sym
//   mode 3: seq_view_bound(kind, a_bound, b_bound) -> 0=lit, 1=concat, 2=choice, 3=base
//   mode 4: coord_cache_evict(size) -> 1 if size >= 256 else 0
//   mode 5: finite_read_budget_ok(remaining) -> 1 if remaining >= 1 else 0
//   mode 6: read_in_bounds(idx, len) -> 1 if 0 <= idx < len else 0
//   mode 7: concat_route(idx, left_len, right_len) -> 0=left, 1=right, 2=oob
//   mode 8: slice_valid(idx, slice_len) -> 1 if valid else 0
//   mode 9: set_hit(idx, len, set_idx) -> 2=oob, 1=hit, 0=base

fn scalar_select(c_lit: int, c_val: int, a_id: int, b_id: int) -> int =
  (a_id == b_id) ? 0 :
  (c_lit != 0) ? ((c_val != 0) ? 0 : 1) : 2;

fn integer_binary(op: int, x: int, y: int) -> int =
  (op == 0) ? (x + y) :
  (op == 1) ? (x - y) :
  (op == 2) ? ((x == y) ? 1 : 0) :
  (op == 3) ? ((x < y) ? 1 : 0) :
  (op == 4) ? ((x > y) ? 1 : 0) :
  (op == 5) ? ((x >= y) ? 1 : 0) :
  (op == 6) ? ((x <= y) ? 1 : 0) : 0;

fn both_eval(a_lit: int, a_val: int, b_lit: int, b_val: int) -> int =
  (a_lit != 0) ? ((a_val != 0) ? ((b_lit != 0) ? ((b_val != 0) ? 1 : 0) : 3) : 0) :
  (b_lit != 0) ? ((b_val != 0) ? 2 : 0) : 4;

fn seq_view_bound(kind: int, a_bound: int, b_bound: int) -> int =
  (kind == 0) ? a_bound :
  (kind == 1) ? (a_bound + b_bound) :
  (kind == 2) ? ((a_bound > b_bound) ? a_bound : b_bound) : a_bound;

fn coord_cache_evict(size: int) -> int =
  (size >= 256) ? 1 : 0;

fn finite_read_budget_ok(remaining: int) -> int =
  (remaining >= 1) ? 1 : 0;

fn read_in_bounds(idx: int, len: int) -> int =
  (idx < len) ? 1 : 0;

fn concat_route(idx: int, left_len: int, right_len: int) -> int =
  (idx < left_len) ? 0 :
  (idx < (left_len + right_len)) ? 1 : 2;

fn slice_valid(idx: int, slice_len: int) -> int =
  (slice_len == 1) ? ((idx == 0) ? 1 : 0) :
  (idx < slice_len) ? 1 : 0;

fn set_hit(idx: int, len: int, set_idx: int) -> int =
  (idx < len) ? ((idx == set_idx) ? 1 : 0) : 2;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? scalar_select(s1, s2, s3, s4) :
  (mode == 1) ? integer_binary(s1, s2, s3) :
  (mode == 2) ? both_eval(s1, s2, s3, s4) :
  (mode == 3) ? seq_view_bound(s1, s2, s3) :
  (mode == 4) ? coord_cache_evict(s1) :
  (mode == 5) ? finite_read_budget_ok(s1) :
  (mode == 6) ? read_in_bounds(s1, s2) :
  (mode == 7) ? concat_route(s1, s2, s3) :
  (mode == 8) ? slice_valid(s1, s2) :
  (mode == 9) ? set_hit(s1, s2, s3) : (0 - 1);
