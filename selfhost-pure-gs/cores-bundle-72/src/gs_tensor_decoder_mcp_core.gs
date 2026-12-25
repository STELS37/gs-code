fn opt_positive_valid(p:int, v:int) -> int = p == 0 ? 1 : v > 0 ? 1 : 0;
fn opt_nonneg_valid(p:int, v:int) -> int = p == 0 ? 1 : v >= 0 ? 1 : 0;
fn config_valid(h:int, qh:int, inter:int, kv_p:int, kv_h:int, hw_p:int, hw:int) -> int =
  h <= 0 ? 0 :
  qh <= 0 ? 0 :
  inter <= 0 ? 0 :
  opt_positive_valid(kv_p, kv_h) == 0 ? 0 :
  opt_positive_valid(hw_p, hw) == 0 ? 0 : 1;
fn rope_layout_valid(p:int, code:int) -> int =
  p == 0 ? 1 : code == 0 ? 1 : code == 1 ? 1 : 0;
fn execution_mode_valid(p:int, code:int) -> int =
  p == 0 ? 1 : code < 0 ? 0 : code <= 3 ? 1 : 0;
fn attn_backend_valid(p:int, is_linear:int) -> int =
  p == 0 ? 1 : is_linear == 0 ? 1 : 0;
fn reuse_mode_valid(code:int) -> int = code < 0 ? 0 : code <= 2 ? 1 : 0;
fn op_valid(code:int) -> int = code < 0 ? 0 : code <= 8 ? 1 : 0;
fn op_needs_model(code:int) -> int = code == 2 ? 1 : code == 8 ? 1 : 0;
fn op_needs_context(code:int) -> int =
  code == 4 ? 1 : code == 5 ? 1 : code == 6 ? 1 : code == 7 ? 1 : 0;
fn op_needs_config(code:int) -> int = code == 0 ? 1 : code == 1 ? 1 : 0;
fn op_allocates_serial(code:int) -> int =
  code == 1 ? 1 : code == 2 ? 1 : code == 5 ? 1 : 0;
fn describe_mode(has_ctx:int) -> int = has_ctx != 0 ? 1 : 0;
fn next_serial(cur:int) -> int = cur + 1;
fn revision_match(has_exp:int, exp_rev:int, act_rev:int) -> int =
  has_exp == 0 ? 1 : exp_rev == act_rev ? 1 : 0;
fn truncate_valid(has_ctx:int, length:int, cur_len:int) -> int =
  has_ctx == 0 ? 0 : length < 0 ? 0 : length <= cur_len ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? opt_positive_valid(a, b) :
  op == 1 ? opt_nonneg_valid(a, b) :
  op == 2 ? config_valid(a, b, c, d, e, f, g) :
  op == 3 ? rope_layout_valid(a, b) :
  op == 4 ? execution_mode_valid(a, b) :
  op == 5 ? attn_backend_valid(a, b) :
  op == 6 ? reuse_mode_valid(a) :
  op == 7 ? op_valid(a) :
  op == 8 ? op_needs_model(a) :
  op == 9 ? op_needs_context(a) :
  op == 10 ? op_needs_config(a) :
  op == 11 ? op_allocates_serial(a) :
  op == 12 ? describe_mode(a) :
  op == 13 ? next_serial(a) :
  op == 14 ? revision_match(a, b, c) :
  op == 15 ? truncate_valid(a, b, c) : 0;
