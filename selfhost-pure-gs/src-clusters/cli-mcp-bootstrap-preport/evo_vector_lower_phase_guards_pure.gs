// Pure-GS port of src/evolution.mjs:19146-19245 (W247)
// vector-machine lowerBoolean, lower, phase & collection/iterate guards
fn cmp_range_ok(signed_ok: int, unsigned_ok: int) -> int =
  (signed_ok != 0 || unsigned_ok != 0) ? 1 : 0;

fn cmp_unsigned_bias(unsigned_ok: int, signed_ok: int, is_eq_ne: int) -> int =
  (unsigned_ok != 0 && signed_ok == 0 && is_eq_ne == 0) ? 1 : 0;

fn cmp_invert_flag(op_id: int) -> int =
  (op_id == 1 || op_id == 3 || op_id == 4) ? 1 : 0;

fn load_forward_action(in_ver: int, in_reads: int) -> int =
  in_ver != 0 ? 1 : (in_reads != 0 ? 2 : 3);

fn shift_const_action(shift_mod32: int, is_rot: int) -> int =
  shift_mod32 == 0 ? 0 : (is_rot != 0 ? 2 : 1);

fn phase_write_cap_ok(writes_len: int) -> int =
  (writes_len >= 1 && writes_len <= 4) ? 1 : 0;

fn phase_versions_cap_ok(ver_size: int) -> int = ver_size <= 16 ? 1 : 0;

fn collection_call_ok(lf: int, has_fn: int, no_req: int, res_i: int, own_i: int, arity: int, p_int: int) -> int =
  (lf != 0 && has_fn != 0 && no_req != 0 && res_i != 0 && own_i != 0 && arity != 0 && p_int != 0) ? 1 : 0;

fn iterate_step_ok(has_st: int, no_req: int, res_i: int, arity: int, p0_i: int, p1_i: int, rest_i: int) -> int =
  (has_st != 0 && no_req != 0 && res_i != 0 && arity != 0 && p0_i != 0 && p1_i != 0 && rest_i != 0) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? cmp_range_ok(a, b) :
  mode == 1 ? cmp_unsigned_bias(a, b, c) :
  mode == 2 ? cmp_invert_flag(a) :
  mode == 3 ? load_forward_action(a, b) :
  mode == 4 ? shift_const_action(a, b) :
  mode == 5 ? phase_write_cap_ok(a) :
  mode == 6 ? phase_versions_cap_ok(a) :
  mode == 7 ? collection_call_ok(a, b, c, d, e, f, g) :
  mode == 8 ? iterate_step_ok(a, b, c, d, e, f, g) :
  999;
