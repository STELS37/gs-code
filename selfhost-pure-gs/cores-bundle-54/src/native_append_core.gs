fn is_append_cand(is_concat:int, is_ints_lit:int, args_len:int) -> int =
  (is_concat == 1) ? ((is_ints_lit == 1) ? ((args_len > 0) ? 1 : 0) : 0) : 0;

fn is_set_cand(is_ints_set:int, has_third:int) -> int =
  (is_ints_set == 1) ? ((has_third == 1) ? 1 : 0) : 0;

fn builder_kind(header_ok:int, prefix_ok:int, append_ok:int, set_ok:int, all_int:int) -> int =
  (header_ok == 1) ? ((prefix_ok == 1) ? ((all_int == 1) ? ((append_ok == 1) ? 1 : ((set_ok == 1) ? 2 : 0)) : 0) : 0) : 0;

fn inline_allowed(indexed_reads:int, work:int, seen_size:int) -> int =
  (indexed_reads == 1) ? ((work > 4 * seen_size + 16) ? 0 : 1) : 0;

fn indexed_read_ok(is_prefix_var:int, arg_idx:int, is_get_or_len:int) -> int =
  (is_prefix_var == 1) ? ((arg_idx == 0) ? ((is_get_or_len == 1) ? 1 : 0) : 0) : 1;

fn capture_start(is_iterate:int) -> int =
  (is_iterate == 1) ? 2 : 3;

fn return_seed(source_val:int) -> int =
  (source_val == 0) ? 1 : 0;

fn set_in_bounds(at_val:int, state_len:int) -> int =
  (state_len > at_val) ? 1 : 0;

fn concat_builder_ok(header_ok:int, is_concat_op:int, prefix_ok:int, reads_prefix:int) -> int =
  (header_ok == 1) ? ((is_concat_op == 1) ? ((prefix_ok == 1) ? ((reads_prefix == 0) ? 1 : 0) : 0) : 0) : 0;

fn append_plan_ok(kind:int, has_guard:int) -> int =
  (kind == 1) ? ((has_guard == 0) ? 1 : 0) : 0;

fn fixed_len_ok(header_ok:int, all_shapes_ok:int) -> int =
  (header_ok == 1) ? ((all_shapes_ok == 1) ? 1 : 0) : 0;

fn dispatch(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_append_cand(a, b, c) :
  (mode == 1) ? is_set_cand(a, b) :
  (mode == 2) ? builder_kind(a, b, c, d, e) :
  (mode == 3) ? inline_allowed(a, b, c) :
  (mode == 4) ? indexed_read_ok(a, b, c) :
  (mode == 5) ? capture_start(a) :
  (mode == 6) ? return_seed(a) :
  (mode == 7) ? set_in_bounds(a, b) :
  (mode == 8) ? concat_builder_ok(a, b, c, d) :
  (mode == 9) ? append_plan_ok(a, b) :
  (mode == 10) ? fixed_len_ok(a, b) : 0;
