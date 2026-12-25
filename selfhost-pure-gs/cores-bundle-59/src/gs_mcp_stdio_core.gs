fn op_mode_valid(mode_id:int, has_input:int) -> int =
  (has_input == 1) ? ((mode_id >= 1) ? ((mode_id <= 16) ? 1 : 0) : 0) : 0;

fn op_mode_handler(mode_id:int) -> int =
  (mode_id == 1) ? 1 :
  (mode_id == 2) ? 2 :
  (mode_id == 3) ? 3 :
  (mode_id == 4) ? 3 :
  (mode_id == 5) ? 4 :
  (mode_id == 6) ? 5 :
  (mode_id == 7) ? 6 :
  (mode_id == 8) ? 7 :
  (mode_id == 9) ? 8 :
  (mode_id == 10) ? 9 :
  (mode_id == 11) ? 10 :
  (mode_id == 12) ? 11 :
  (mode_id >= 13) ? ((mode_id <= 16) ? 12 : 0) : 0;

fn op_mode_max_opts(mode_id:int) -> int =
  (mode_id == 1) ? 2 :
  (mode_id == 2) ? 5 :
  (mode_id == 3) ? 0 :
  (mode_id == 4) ? 0 :
  (mode_id == 5) ? 1 :
  (mode_id == 6) ? 5 :
  (mode_id == 7) ? 4 :
  (mode_id == 8) ? 3 :
  (mode_id == 9) ? 2 :
  (mode_id == 10) ? 5 :
  (mode_id == 11) ? 11 :
  (mode_id == 12) ? 5 :
  (mode_id >= 13) ? ((mode_id <= 16) ? 4 : 0) : 0;

fn op_native_format(mode_id:int) -> int =
  (mode_id == 13) ? 1 :
  (mode_id == 14) ? 2 :
  (mode_id == 15) ? 3 :
  (mode_id == 16) ? 4 : 0;

fn op_validate_step(flag_known:int, has_value:int, already_seen:int) -> int =
  (flag_known == 1) ? ((has_value == 1) ? ((already_seen == 0) ? 1 : 0) : 0) : 0;

fn op_validate_mode_opts(mode_id:int, opt_pairs:int, has_odd:int, has_bad:int, has_state_store:int) -> int =
  (mode_id < 1) ? 0 :
  (mode_id > 16) ? 0 :
  (has_odd == 1) ? 0 :
  (has_bad == 1) ? 0 :
  (opt_pairs > op_mode_max_opts(mode_id)) ? 0 :
  (mode_id == 12) ? ((has_state_store == 1) ? 1 : 0) : 1;

fn op_is_native(mode_id:int) -> int =
  (mode_id >= 13) ? ((mode_id <= 16) ? 1 : 0) : 0;

fn op_is_shared_connect(mode_id:int) -> int =
  (mode_id == 3) ? 1 : ((mode_id == 4) ? 1 : 0);

fn dispatch_lo(op:int, a:int, b:int, c:int) -> int =
  (op == 1) ? op_mode_valid(a, b) :
  (op == 2) ? op_mode_handler(a) :
  (op == 3) ? op_mode_max_opts(a) :
  (op == 4) ? op_native_format(a) : 0;

fn dispatch_hi(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (op == 5) ? op_validate_step(a, b, c) :
  (op == 6) ? op_validate_mode_opts(a, b, c, d, e) :
  (op == 7) ? op_is_native(a) :
  (op == 8) ? op_is_shared_connect(a) : 0;

fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op <= 4) ? dispatch_lo(op, a, b, c) : dispatch_hi(op, a, b, c, d, e);
