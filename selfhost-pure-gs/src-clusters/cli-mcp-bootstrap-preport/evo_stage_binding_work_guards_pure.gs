// evo_stage_binding_work_guards_pure.gs — src/evolution.mjs:17946-18045
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: mandatory_sink_ok(non_var_missing) -> 1/0
// mode 2: iter_stage_ok(has_step, has_req, p0_ok, p1_int, res_ok) -> 1/0
// mode 3: scalar_step_ok(steps, is_scalar_type) -> 1/0 (steps <= 128)
// mode 4: ints_len_ok(has_val, is_obj, is_safe_int) -> 1/0
// mode 5: scalar_op_ok(is_pure_scalar, is_var, in_env) -> 1/0
// mode 6: stage_copy_cost(n, length, is_inline) -> 0 or n*length
// mode 7: graph_work_ok(work) -> 1/0 (work <= 8192)
fn evo_sink_ok(miss: int) -> int =
  miss == 0 ? 1 : 0;

fn evo_iter_ok(hs: int, hr: int, p0: int, p1: int, ro: int) -> int =
  hs != 0 && hr == 0 && p0 != 0 && p1 != 0 && ro != 0 ? 1 : 0;

fn evo_step_ok(st: int, sc: int) -> int =
  st <= 128 && sc != 0 ? 1 : 0;

fn evo_ilen_ok(hv: int, io: int, si: int) -> int =
  hv != 0 && io != 0 && si != 0 ? 1 : 0;

fn evo_sop_ok(ps: int, iv: int, ie: int) -> int =
  ps != 0 && (iv == 0 || ie != 0) ? 1 : 0;

fn evo_copy_cost(n: int, ln: int, inl: int) -> int =
  inl != 0 ? 0 : n * ln;

fn evo_gwork_ok(w: int) -> int =
  w <= 8192 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_sink_ok(a)
  : mode == 2 ? evo_iter_ok(a, b, c, d, e)
  : mode == 3 ? evo_step_ok(a, b)
  : mode == 4 ? evo_ilen_ok(a, b, c)
  : mode == 5 ? evo_sop_ok(a, b, c)
  : mode == 6 ? evo_copy_cost(a, b, c)
  : mode == 7 ? evo_gwork_ok(a)
  : 0;
