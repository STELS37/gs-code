fn cmp_code(a:int, b:int) -> int = a < b ? 0 : a > b ? 2 : 1;
fn receipt_valid(keys_ok:int, schema_ok:int, hash_ok:int, is_arr:int) -> int =
  keys_ok == 0 ? 0 : schema_ok == 0 ? 0 : hash_ok == 0 ? 0 : is_arr == 0 ? 0 : 1;
fn test_entry_valid(keys_ok:int, id_ok:int, id_dup:int, is_arr:int) -> int =
  keys_ok == 0 ? 0 : id_ok == 0 ? 0 : id_dup != 0 ? 0 : is_arr == 0 ? 0 : 1;
fn file_entry_valid(keys_ok:int, f_ok:int, f_dup:int, in_src:int, hash_ok:int, is_arr:int) -> int =
  keys_ok == 0 ? 0 : f_ok == 0 ? 0 : f_dup != 0 ? 0 : in_src == 0 ? 0 : hash_ok == 0 ? 0 : is_arr == 0 ? 0 : 1;
fn line_in_bounds(safe_int:int, line:int, has_last:int, last_line:int) -> int =
  safe_int == 0 ? 0 : line < 1 ? 0 : has_last == 0 ? 0 : line <= last_line ? 1 : 0;
fn target_kind(focus_len:int, is_file:int, has_ord:int) -> int =
  focus_len == 0 ? 0 : is_file != 0 ? 0 : has_ord != 0 ? 2 : 1;
fn is_valid_obj_keys(is_obj:int, bad_keys:int) -> int =
  is_obj != 0 ? (bad_keys == 0 ? 1 : 0) : 0;
fn memo_hit(in_memo:int) -> int = in_memo != 0 ? 1 : 0;
fn file_end_update(is_file:int, cur_end:int, node_end:int) -> int =
  is_file != 0 ? node_end : cur_end;
fn nonempty_len(len:int) -> int = len > 0 ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? cmp_code(a, b) :
  op == 1 ? receipt_valid(a, b, c, d) :
  op == 2 ? test_entry_valid(a, b, c, d) :
  op == 3 ? file_entry_valid(a, b, c, d, e, f) :
  op == 4 ? line_in_bounds(a, b, c, d) :
  op == 5 ? target_kind(a, b, c) :
  op == 6 ? is_valid_obj_keys(a, b) :
  op == 7 ? memo_hit(a) :
  op == 8 ? file_end_update(a, b, c) :
  op == 9 ? nonempty_len(a) : 999;
