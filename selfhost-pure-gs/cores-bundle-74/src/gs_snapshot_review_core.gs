fn str_weight(len:int) -> int = 24 + len * 2;
fn prim_weight() -> int = 8;
fn obj_weight(n_entries:int, key_chars_sum:int) -> int = 64 + n_entries * 24 + key_chars_sum * 2;
fn array_weight(n_elems:int) -> int = 64 + n_elems * 8;
fn entry_bytes(report_bytes:int, key_len:int) -> int = report_bytes + key_len * 2 + 256;
fn should_bypass(entry_b:int, budget:int) -> int = entry_b > budget ? 1 : 0;
fn review_action(closed:int, hit:int, entry_b:int, budget:int) -> int =
  closed != 0 ? 0 :
  hit != 0 ? 1 :
  entry_b > budget ? 2 : 3;
fn needs_evict(estimated_bytes:int, target:int, entry_count:int) -> int =
  entry_count > 0 ? (estimated_bytes > target ? 1 : 0) : 0;
fn seal_total_weight(n_obj:int, n_arr:int, arr_elems:int, n_str:int, str_chars:int, n_prim:int, kv_chars:int) -> int =
  n_obj * 64 + n_arr * 64 + arr_elems * 8 + n_str * 24 + str_chars * 2 + n_prim * 8 + kv_chars * 2;
fn after_remove_bytes(estimated_bytes:int, entry_b:int) -> int =
  estimated_bytes >= entry_b ? estimated_bytes - entry_b : 0;
fn after_insert_bytes(estimated_bytes:int, entry_b:int) -> int =
  estimated_bytes + entry_b;
fn evict_delta(estimated_bytes:int, target:int) -> int =
  estimated_bytes > target ? estimated_bytes - target : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? str_weight(a) :
  op == 1 ? prim_weight() :
  op == 2 ? obj_weight(a, b) :
  op == 3 ? array_weight(a) :
  op == 4 ? entry_bytes(a, b) :
  op == 5 ? should_bypass(a, b) :
  op == 6 ? review_action(a, b, c, d) :
  op == 7 ? needs_evict(a, b, c) :
  op == 8 ? seal_total_weight(a, b, c, d, e, f, g) :
  op == 9 ? after_remove_bytes(a, b) :
  op == 10 ? after_insert_bytes(a, b) :
  op == 11 ? evict_delta(a, b) : 999;
