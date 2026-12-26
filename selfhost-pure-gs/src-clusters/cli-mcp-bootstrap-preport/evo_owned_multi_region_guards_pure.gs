// evo_owned_multi_region_guards_pure.gs — src/evolution.mjs:17746-17845
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: fixed_len_op(is_var, is_set, is_map, is_if, is_rec) -> 1=var/set/map, 2=if, 3=rec, 0=reject
// mode 2: multi_reg_fn_ok(has_fn, res_ok, params_ok, is_total) -> 1/0
// mode 3: multi_reg_cand(valid, multi_ints, has_ints) -> 1/0
// mode 4: work_ok(work) -> 1 if work <= 8192 else 0
// mode 5: depth_ok(depth) -> 1 if depth <= 64 else 0
// mode 6: scalar_call_ok(is_call, is_scalar, all_scalar, any_seq, has_fn, has_req, is_total) -> 1/0
// mode 7: mandatory_arg(is_if, in_yes, in_no, is_short_circ) -> 1/0
fn evo_fl_op(is_v: int, is_s: int, is_m: int, is_i: int, is_r: int) -> int =
  is_v != 0 || is_s != 0 || is_m != 0 ? 1
  : is_i != 0 ? 2
  : is_r != 0 ? 3
  : 0;

fn evo_mr_fn(has_fn: int, res_ok: int, par_ok: int, tot: int) -> int =
  has_fn != 0 && res_ok != 0 && par_ok != 0 && tot != 0 ? 1 : 0;

fn evo_mr_cand(valid: int, multi: int, has_i: int) -> int =
  valid != 0 && multi != 0 && has_i != 0 ? 1 : 0;

fn evo_work_ok(w: int) -> int =
  w <= 8192 ? 1 : 0;

fn evo_depth_ok(d: int) -> int =
  d <= 64 ? 1 : 0;

fn evo_sc_ok(is_c: int, is_sc: int, all_sc: int, any_seq: int, has_fn: int, has_req: int, tot: int) -> int =
  is_c != 0 && is_sc != 0 && (all_sc != 0 || any_seq != 0) && has_fn != 0 && has_req == 0 && tot != 0 ? 1 : 0;

fn evo_mand_arg(is_if: int, in_y: int, in_n: int, sc: int) -> int =
  is_if != 0 ? (in_y != 0 && in_n != 0 ? 1 : 0)
  : sc == 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_fl_op(a, b, c, d, e)
  : mode == 2 ? evo_mr_fn(a, b, c, d)
  : mode == 3 ? evo_mr_cand(a, b, c)
  : mode == 4 ? evo_work_ok(a)
  : mode == 5 ? evo_depth_ok(a)
  : mode == 6 ? evo_sc_ok(a, b, c, d, e, f, g)
  : mode == 7 ? evo_mand_arg(a, b, c, d)
  : 0;
