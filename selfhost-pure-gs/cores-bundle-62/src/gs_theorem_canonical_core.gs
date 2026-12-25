fn op_is_tree(edge_sum:int, vertex_cnt:int) -> int =
  (vertex_cnt >= 1) ? ((edge_sum == (2 * (vertex_cnt - 1))) ? 1 : 0) : 0;

fn op_graph_size_ok(vertex_cnt:int) -> int =
  (vertex_cnt <= 1024) ? 1 : 0;

fn op_code_len_ok(length:int) -> int =
  (length <= 65536) ? 1 : 0;

fn op_peel_continue(remaining:int, layer_len:int) -> int =
  (remaining <= 2) ? 1 : ((layer_len == 0) ? 0 : 2);

fn op_root_choice(k0:int, k1:int) -> int =
  (k0 == 1) ? 0 : ((k1 == 1) ? 1 : 0);

fn op_core_match(comp_cnt:int, comp0_rows:int, input_len:int) -> int =
  (comp_cnt == 1) ? ((comp0_rows == input_len) ? 1 : 0) : 0;

fn op_embed_header_ok(key_eq:int, rows_eq:int, cols_eq:int, arrays_ok:int) -> int =
  (key_eq == 1) ? ((rows_eq == 1) ? ((cols_eq == 1) ? ((arrays_ok == 1) ? 1 : 0) : 0) : 0) : 0;

fn op_embed_id_ok(is_safe:int, nonneg:int, not_dup:int) -> int =
  (is_safe == 1) ? ((nonneg == 1) ? ((not_dup == 1) ? 1 : 0) : 0) : 0;

fn op_code_len_step(acc:int, edge_len:int) -> int =
  acc + edge_len + 1;

fn op_cmp_int(a:int, b:int) -> int =
  (a < b) ? 0 : ((a > b) ? 2 : 1);

fn op_embed_tick(rows_len:int, cols_len:int) -> int =
  rows_len + cols_len + 1;

fn dispatch_lo(op:int, a:int, b:int, c:int, d:int) -> int =
  (op == 1) ? op_is_tree(a, b) :
  (op == 2) ? op_graph_size_ok(a) :
  (op == 3) ? op_code_len_ok(a) :
  (op == 4) ? op_peel_continue(a, b) :
  (op == 5) ? op_root_choice(a, b) :
  (op == 6) ? op_core_match(a, b, c) : 0;

fn dispatch_hi(op:int, a:int, b:int, c:int, d:int) -> int =
  (op == 7) ? op_embed_header_ok(a, b, c, d) :
  (op == 8) ? op_embed_id_ok(a, b, c) :
  (op == 9) ? op_code_len_step(a, b) :
  (op == 10) ? op_cmp_int(a, b) :
  (op == 11) ? op_embed_tick(a, b) : 0;

fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op <= 6) ? dispatch_lo(op, a, b, c, d) : dispatch_hi(op, a, b, c, d);
