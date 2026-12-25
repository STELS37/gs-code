// Pure-GS zero-libc port of src/evolution.mjs inventory trie guards (W59).
// Mirrors leaf/branch/build/insert count & split rules (lines 1500-1538).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: is_leaf_size(count, leaf_size) -> 1 leaf, 0 branch, -1 invalid
//   mode=2: branch_total_count(c0, c1, c2, c3) -> sum or -1 invalid
//   mode=3: insert_count_delta(is_branch, already_present) -> 0 dup, 1 add
//   mode=4: insert_next_count(cur_count, is_branch, already_present) -> new count or -1
//   mode=5: should_split_leaf(cur_count, leaf_size, already_present) -> 1 split, 0 keep, -1 invalid
//   mode=6: is_hex_digit_code(ch) -> 1 hex, 0 non-hex

fn is_leaf_size(count:int, leaf_size:int) -> int =
  (count < 0 || leaf_size < 1) ? -1 : (count <= leaf_size ? 1 : 0);

fn branch_total_count(c0:int, c1:int, c2:int, c3:int) -> int =
  (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) ? -1 : (c0 + c1 + c2 + c3);

fn insert_count_delta(is_branch:int, already_present:int) -> int =
  (is_branch == 0 && already_present != 0) ? 0 : 1;

fn insert_next_count(cur_count:int, is_branch:int, already_present:int) -> int =
  cur_count < 0 ? -1 : (cur_count + insert_count_delta(is_branch, already_present));

fn should_split_leaf(cur_count:int, leaf_size:int, already_present:int) -> int =
  (cur_count < 0 || leaf_size < 1) ? -1 :
  ((already_present == 0 && cur_count + 1 > leaf_size) ? 1 : 0);

fn is_hex_digit_code(ch:int) -> int =
  ((ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 70) || (ch >= 97 && ch <= 102)) ? 1 : 0;

fn selftest() -> int =
  is_leaf_size(16, 16) != 1 ? 1 :
  (is_leaf_size(17, 16) != 0 ? 2 :
  (is_leaf_size(1, 0) != -1 ? 3 :
  (branch_total_count(3, 4, 5, 6) != 18 ? 4 :
  (branch_total_count(3, -1, 5, 6) != -1 ? 5 :
  (insert_count_delta(0, 1) != 0 ? 6 :
  (insert_count_delta(0, 0) != 1 ? 7 :
  (insert_next_count(10, 0, 1) != 10 ? 8 :
  (insert_next_count(10, 0, 0) != 11 ? 9 :
  (should_split_leaf(16, 16, 0) != 1 ? 10 :
  (should_split_leaf(16, 16, 1) != 0 ? 11 :
  (is_hex_digit_code(102) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? is_leaf_size(a, b) :
  (mode == 2 ? branch_total_count(a, b, c, d) :
  (mode == 3 ? insert_count_delta(a, b) :
  (mode == 4 ? insert_next_count(a, b, c) :
  (mode == 5 ? should_split_leaf(a, b, c) :
  (mode == 6 ? is_hex_digit_code(a) : -99))))));
