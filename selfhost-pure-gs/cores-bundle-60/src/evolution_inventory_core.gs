fn is_valid_id_shape(len:int, non_hex_cnt:int) -> int =
  (len == 64) ? ((non_hex_cnt == 0) ? 1 : 0) : 0;

fn is_valid_prefix_shape(len:int, non_hex_cnt:int) -> int =
  (len >= 65) ? 0 : ((non_hex_cnt == 0) ? 1 : 0);

fn should_be_leaf(ids_len:int) -> int =
  (ids_len >= 33) ? 0 : 1;

fn verify_summary_match(keys_ok:int, prefix_ok:int, hash_ok:int, count_ok:int, exp_match:int) -> int =
  (keys_ok == 1) ?
    ((prefix_ok == 1) ?
      ((hash_ok == 1) ?
        ((count_ok == 1) ?
          ((exp_match == 1) ? 1 : 0) : 0) : 0) : 0) : 0;

fn verify_leaf_header(keys_ok:int, count:int, ids_len:int) -> int =
  (keys_ok == 1) ?
    ((count == ids_len) ?
      ((count >= 33) ? 0 : 1) : 0) : 0;

fn verify_leaf_item(id_valid:int, starts_with:int, strictly_gt:int) -> int =
  (id_valid == 1) ?
    ((starts_with == 1) ?
      ((strictly_gt == 1) ? 1 : 0) : 0) : 0;

fn verify_branch_header(keys_ok:int, count:int, prefix_len:int, children_len:int) -> int =
  (keys_ok == 1) ?
    ((count >= 33) ?
      ((prefix_len >= 64) ? 0 :
        ((children_len >= 1) ?
          ((children_len >= 17) ? 0 : 1) : 0)) : 0) : 0;

fn verify_branch_child(starts_with:int, len_eq_plus1:int, strictly_gt:int, child_count:int) -> int =
  (starts_with == 1) ?
    ((len_eq_plus1 == 1) ?
      ((strictly_gt == 1) ?
        ((child_count >= 1) ? 1 : 0) : 0) : 0) : 0;

fn verify_actual_match(hash_eq:int, count_eq:int) -> int =
  (hash_eq == 1) ? ((count_eq == 1) ? 1 : 0) : 0;

fn insert_count_next(old_count:int, already_present:int) -> int =
  (already_present == 1) ? old_count : (old_count + 1);

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_valid_id_shape(a, b) :
  (mode == 1) ? is_valid_prefix_shape(a, b) :
  (mode == 2) ? should_be_leaf(a) :
  (mode == 3) ? verify_summary_match(a, b, c, d, e) :
  (mode == 4) ? verify_leaf_header(a, b, c) :
  (mode == 5) ? verify_leaf_item(a, b, c) :
  (mode == 6) ? verify_branch_header(a, b, c, d) :
  (mode == 7) ? verify_branch_child(a, b, c, d) :
  (mode == 8) ? verify_actual_match(a, b) :
  (mode == 9) ? insert_count_next(a, b) :
  999;
