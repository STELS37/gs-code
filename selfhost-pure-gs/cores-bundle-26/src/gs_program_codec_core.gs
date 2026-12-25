// Pure-GS canonical content-addressed program graph codec & index core
// Extracted from gs-code/src/native-program-codec.mjs (16,441 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//
// Modes:
//   0: pc_is_lower_hex(ch)                                  1 if ASCII 0-9 or a-f else 0
//   1: pc_is_hash_len(n)                                    1 if n == 64 else 0
//   2: pc_fanout_chunks(children)                           max(1, ceil(children / 32)) for 0..512
//   3: pc_index_levels(fn_count)                            fanout-32 Merkle index level count
//   4: pc_check_envelope(sch, root, sem, is_arr, keys_len)  1 if valid wire envelope else 0
//   5: pc_check_object_entry(pair, h_ok, not_dup, fp_ok)    1 if valid object entry else 0
//   6: pc_check_expr_children(is_expr, has_args, ch_ok)     1 if valid stored expression else 0
//   7: pc_check_dense_array(keys_len, arr_len)              1 if keys_len == arr_len + 1 else 0
//   8: pc_kind_match(expected, actual)                      1 if expected == actual else 0
//   9: pc_serialized_fns(total_fns, reused_fns)             max(0, total_fns - reused_fns)

fn pc_is_lower_hex(ch: int) -> int =
  (ch < 48) ? 0 :
  (ch <= 57) ? 1 :
  (ch < 97) ? 0 :
  (ch <= 102) ? 1 : 0;

fn pc_is_hash_len(n: int) -> int =
  (n == 64) ? 1 : 0;

fn pc_ceil32_128(n: int) -> int =
  (n <= 0) ? 0 :
  (n <= 32) ? 1 :
  (n <= 64) ? 2 :
  (n <= 96) ? 3 : 4;

fn pc_ceil32(n: int) -> int =
  (n <= 128) ? pc_ceil32_128(n) :
  (n <= 256) ? (4 + pc_ceil32_128(n - 128)) :
  (n <= 384) ? (8 + pc_ceil32_128(n - 256)) :
  (12 + pc_ceil32_128(n - 384));

fn pc_fanout_chunks(children: int) -> int =
  (children <= 32) ? 1 : pc_ceil32(children);

fn pc_index_levels(fn_count: int) -> int =
  (fn_count <= 32) ? 1 :
  (fn_count <= 1024) ? 2 :
  (fn_count <= 32768) ? 3 :
  (fn_count <= 1048576) ? 4 : 5;

fn pc_check_envelope(sch: int, root: int, sem: int, is_arr: int, keys_len: int) -> int =
  (sch == 0) ? 0 :
  (root == 0) ? 0 :
  (sem == 0) ? 0 :
  (is_arr == 0) ? 0 :
  (keys_len == 4) ? 1 : 0;

fn pc_check_object_entry(pair: int, h_ok: int, not_dup: int, fp_ok: int) -> int =
  (pair == 0) ? 0 :
  (h_ok == 0) ? 0 :
  (not_dup == 0) ? 0 :
  (fp_ok != 0) ? 1 : 0;

fn pc_check_expr_children(is_expr: int, has_args: int, ch_ok: int) -> int =
  (is_expr == 0) ? 1 :
  (has_args != 0) ? 0 :
  (ch_ok != 0) ? 1 : 0;

fn pc_check_dense_array(keys_len: int, arr_len: int) -> int =
  (keys_len == (arr_len + 1)) ? 1 : 0;

fn pc_kind_match(expected: int, actual: int) -> int =
  (expected == actual) ? 1 : 0;

fn pc_serialized_fns(total_fns: int, reused_fns: int) -> int =
  (reused_fns >= total_fns) ? 0 : (total_fns - reused_fns);

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? pc_is_lower_hex(s1) :
  (mode == 1) ? pc_is_hash_len(s1) :
  (mode == 2) ? pc_fanout_chunks(s1) :
  (mode == 3) ? pc_index_levels(s1) :
  (mode == 4) ? pc_check_envelope(s1, s2, s3, s4, s5) :
  (mode == 5) ? pc_check_object_entry(s1, s2, s3, s4) :
  (mode == 6) ? pc_check_expr_children(s1, s2, s3) :
  (mode == 7) ? pc_check_dense_array(s1, s2) :
  (mode == 8) ? pc_kind_match(s1, s2) :
  (mode == 9) ? pc_serialized_fns(s1, s2) : (0 - 1);
