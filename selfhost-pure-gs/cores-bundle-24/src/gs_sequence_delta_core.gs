// Pure-GS exact sequence delta coordinate, wire-cost & patch-selection core
// Extracted from gs-code/src/native-sequence-delta.mjs (17,335 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: sd_edit_coord_valid(base_len, at, remove, ins_len, prev_end, is_first)
//   1: sd_edit_next_produced(produced, at, prev_end, ins_len)
//   2: sd_result_len_valid(produced, base_len, end)
//   3: sd_codec_min_bytes(is_ints)
//   4: sd_array_lower_bound(count, min_elem_bytes)
//   5: sd_range_lower_bound(at_digits, rem_digits, ins_count, min_elem_bytes)
//   6: sd_patch_cost_total(base_len_digits, range_count, sum_range_bytes, journal)
//   7: sd_choose_patch_vs_full(cost, after_min, before_min, journal)
//   8: sd_min_wire_size_prim(type_id)
//   9: sd_item_coord_valid(idx, prev_plus1, storage_len)
//  10: sd_use_sparse(a, b, lo, sparse_count, sparse_bytes, one_lower)

fn sd_max_u32() -> int = 4294967295;

fn sd_edit_coord_valid(base_len: int, at: int, remove: int, ins_len: int, prev_end: int, is_first: int) -> int =
  (at <= base_len && remove <= base_len - at && (is_first != 0 || at > prev_end) && (remove != 0 || ins_len != 0)) ? 1 : 0;

fn sd_edit_next_produced(produced: int, at: int, prev_end: int, ins_len: int) -> int =
  (at >= prev_end && produced + (at - prev_end) + ins_len <= sd_max_u32()) ? (produced + (at - prev_end) + ins_len) : -1;

fn sd_result_len_valid(produced: int, base_len: int, end: int) -> int =
  (base_len >= end && produced + (base_len - end) <= sd_max_u32()) ? (produced + (base_len - end)) : -1;

fn sd_codec_min_bytes(is_ints: int) -> int =
  (is_ints == 1) ? 3 : 2;

fn sd_array_lower_bound(count: int, min_elem_bytes: int) -> int =
  (count == 0) ? 2 : ((min_elem_bytes + 1) * count + 1);

fn sd_range_lower_bound(at_digits: int, rem_digits: int, ins_count: int, min_elem_bytes: int) -> int =
  4 + at_digits + rem_digits + 2 + ((ins_count > 1) ? (ins_count - 1) : 0) + ins_count * min_elem_bytes;

fn sd_patch_cost_total(base_len_digits: int, range_count: int, sum_range_bytes: int, journal: int) -> int =
  22 + base_len_digits + ((range_count > 1) ? (range_count - 1) : 0) + sum_range_bytes + ((journal == 1) ? 0 : 40);

fn sd_choose_patch_vs_full(cost: int, after_min: int, before_min: int, journal: int) -> int =
  (cost < (after_min + ((journal == 1) ? (before_min + 7) : 0))) ? 1 : 0;

fn sd_min_wire_size_prim(type_id: int) -> int =
  (type_id == 1 || type_id == 2) ? 2 :
  ((type_id == 3) ? 3 :
  ((type_id == 4) ? 4 : 0));

fn sd_item_coord_valid(idx: int, prev_plus1: int, storage_len: int) -> int =
  (idx + 1 > prev_plus1 && idx < storage_len) ? 1 : 0;

fn sd_use_sparse(a: int, b: int, lo: int, sparse_count: int, sparse_bytes: int, one_lower: int) -> int =
  (a == b && a > lo && sparse_count > 1 && sparse_bytes < one_lower) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? sd_edit_coord_valid(s1, s2, s3, s4, s5, s6) :
  ((op == 1) ? sd_edit_next_produced(s1, s2, s3, s4) :
  ((op == 2) ? sd_result_len_valid(s1, s2, s3) :
  ((op == 3) ? sd_codec_min_bytes(s1) :
  ((op == 4) ? sd_array_lower_bound(s1, s2) :
  ((op == 5) ? sd_range_lower_bound(s1, s2, s3, s4) :
  ((op == 6) ? sd_patch_cost_total(s1, s2, s3, s4) :
  ((op == 7) ? sd_choose_patch_vs_full(s1, s2, s3, s4) :
  ((op == 8) ? sd_min_wire_size_prim(s1) :
  ((op == 9) ? sd_item_coord_valid(s1, s2, s3) :
  ((op == 10) ? sd_use_sparse(s1, s2, s3, s4, s5, s6) : -1))))))))));
