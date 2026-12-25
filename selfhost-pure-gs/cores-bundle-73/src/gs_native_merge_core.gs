fn same_id(a:int, b:int) -> int = a == b ? 1 : 0;
fn sig_prefix_ok(b_sig:int, c_sig:int, p_sig:int) -> int =
  c_sig == b_sig ? (p_sig == b_sig ? 1 : 0) : 0;
fn shape_match(has_args:int, b_shape:int, c_shape:int, p_shape:int) -> int =
  has_args == 1 ? (b_shape == c_shape ? (b_shape == p_shape ? 1 : 0) : 0) : 0;
fn merge_node_decision(b_id:int, c_id:int, p_id:int, has_args:int, b_shape:int, c_shape:int, p_shape:int) -> int =
  c_id == p_id ? 1 :
  b_id == p_id ? 1 :
  b_id == c_id ? 2 :
  shape_match(has_args, b_shape, c_shape, p_shape) == 1 ? 3 : 4;
fn merge_fn_decision(b_hash:int, c_hash:int, p_hash:int) -> int =
  c_hash == p_hash ? 1 :
  b_hash == p_hash ? 1 :
  b_hash == c_hash ? 2 : 3;
fn merge_addition_decision(exists:int, existing_hash:int, proposed_hash:int) -> int =
  exists == 0 ? 1 :
  existing_hash == proposed_hash ? 2 : 3;
fn sum_conflicts(body_c:int, req_c:int, ens_c:int, add_c:int) -> int =
  body_c + req_c + ens_c + add_c;
fn merge_status(sig_ok:int, body_c:int, req_c:int, ens_c:int, add_c:int) -> int =
  sig_ok == 1 ? (sum_conflicts(body_c, req_c, ens_c, add_c) == 0 ? 0 : 1) : 1;
fn merge_total_conflicts(sig_ok:int, body_c:int, req_c:int, ens_c:int, add_c:int) -> int =
  sig_ok == 0 ? 1 : sum_conflicts(body_c, req_c, ens_c, add_c);
fn merge_fn_combined(b_hash:int, c_hash:int, p_hash:int, body_d:int, req_c:int, ens_c:int) -> int =
  merge_fn_decision(b_hash, c_hash, p_hash) == 3 ? ((body_d == 4 ? 1 : 0) + req_c + ens_c) : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? same_id(a, b) :
  op == 1 ? sig_prefix_ok(a, b, c) :
  op == 2 ? merge_node_decision(a, b, c, d, e, f, g) :
  op == 3 ? merge_fn_decision(a, b, c) :
  op == 4 ? merge_addition_decision(a, b, c) :
  op == 5 ? merge_status(a, b, c, d, e) :
  op == 6 ? merge_total_conflicts(a, b, c, d, e) :
  op == 7 ? merge_fn_combined(a, b, c, d, e, f) : 999;
