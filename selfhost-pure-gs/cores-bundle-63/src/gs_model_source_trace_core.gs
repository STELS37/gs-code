fn op_member_guard(owner_str:int, type_str:int, has_pos:int) -> int =
  (owner_str == 1) ? ((type_str == 1) ? ((has_pos == 1) ? 1 : 0) : 0) : 0;

fn op_add_pos_action(has_start:int, pos_eq_start:int, has_pos:int) -> int =
  (has_pos == 0) ? 0 :
  (has_start == 0) ? 1 :
  (pos_eq_start == 1) ? 0 : 2;

fn op_ref_guard(has_pos:int, id_str:int, has_rec:int, eq_start:int, seen:int) -> int =
  (has_pos == 0) ? 0 :
  (id_str == 0) ? 0 :
  (has_rec == 0) ? 1 :
  (eq_start == 1) ? 0 :
  (seen == 1) ? 0 : 2;

fn op_span_end(start:int, name_len:int) -> int =
  start + name_len;

fn op_rel_pos(pos:int, origin:int) -> int =
  (pos >= origin) ? (pos - origin) : 0;

fn op_replay_pos(origin:int, rel_pos:int) -> int =
  origin + rel_pos;

fn op_begin_expr_ok(capturing:int) -> int =
  (capturing == 0) ? 1 : 0;

fn op_bind_ok(has_rec:int, at_nonneg:int, slice_ok:int, not_dup:int) -> int =
  (has_rec == 1) ? ((at_nonneg == 1) ? ((slice_ok == 1) ? ((not_dup == 1) ? 1 : 0) : 0) : 0) : 0;

fn op_record_visible(has_start:int, ref_cnt:int) -> int =
  (has_start == 1) ? 1 : ((ref_cnt > 0) ? 1 : 0);

fn op_replay_op_valid(op_code:int) -> int =
  (op_code >= 1) ? ((op_code <= 4) ? 1 : 0) : 0;

fn op_next_ordinal(cur:int) -> int =
  cur + 1;

fn dispatch_lo(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (op == 1) ? op_member_guard(a, b, c) :
  (op == 2) ? op_add_pos_action(a, b, c) :
  (op == 3) ? op_ref_guard(a, b, c, d, e) :
  (op == 4) ? op_span_end(a, b) :
  (op == 5) ? op_rel_pos(a, b) :
  (op == 6) ? op_replay_pos(a, b) : 0;

fn dispatch_hi(op:int, a:int, b:int, c:int, d:int) -> int =
  (op == 7) ? op_begin_expr_ok(a) :
  (op == 8) ? op_bind_ok(a, b, c, d) :
  (op == 9) ? op_record_visible(a, b) :
  (op == 10) ? op_replay_op_valid(a) :
  (op == 11) ? op_next_ordinal(a) : 0;

fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op <= 6) ? dispatch_lo(op, a, b, c, d, e) : dispatch_hi(op, a, b, c, d);
