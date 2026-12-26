fn heap_remove_should_repair(i: int, heap_len: int) -> int =
  i < heap_len ? 1 : 0;

fn is_nonempty_heap(heap_len: int) -> int =
  heap_len > 0 ? 1 : 0;

fn is_record_shape(not_null: int, is_obj: int, is_arr: int) -> int =
  (not_null == 1 && is_obj == 1 && is_arr == 0) ? 1 : 0;

fn repair_rows_full(visited: int, count: int) -> int =
  visited == count ? 1 : 0;

fn binding_path_valid(all_names_ok: int, is_str: int, has_source: int, has_param: int) -> int =
  (all_names_ok == 1 && is_str == 1 && has_source == 1 && has_param == 1) ? 1 : 0;

fn binding_leaf_ok(is_seq_elem: int, type_eq: int, children_size: int) -> int =
  (is_seq_elem == 1 && type_eq == 1 && children_size == 0) ? 1 : 0;

fn binding_overlap_ok(has_existing_source: int) -> int =
  has_existing_source == 0 ? 1 : 0;

fn placeholder_conflict_ok(has_source: int, present: int) -> int =
  (has_source == 1 && present == 1) ? 0 : 1;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? 32001 :
  op == 1 ? heap_remove_should_repair(a, b) :
  op == 2 ? is_nonempty_heap(a) :
  op == 3 ? is_record_shape(a, b, c) :
  op == 4 ? repair_rows_full(a, b) :
  op == 5 ? binding_path_valid(a, b, c, d) :
  op == 6 ? binding_leaf_ok(a, b, c) :
  op == 7 ? binding_overlap_ok(a) :
  op == 8 ? placeholder_conflict_ok(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d);
