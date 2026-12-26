// evo_affine_basis_defs_guards_pure.gs — src/evolution.mjs:18346-18445
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: refine_quad(is_poly, checked) -> 1/0
// mode 2: exact_div(div_pos, is_one, rem_zero) -> 0=err, 1=id, 2=undef, 3=ok
// mode 3: is_arith(is_int, is_lit, is_var, is_ring, args_ok) -> 1/0
// mode 4: sym_route(op_k, in_defs, in_idx) -> 1=lit, 2=def, 3=idx, 4=neg, 5=bin, 0=err
// mode 5: def_affine_ok(in_idx, in_defs, is_aff) -> 1/0
// mode 6: work_budget_ok(work, cost, max_work) -> 1/0
fn evo_ref_q(ip: int, ck: int) -> int =
  ip != 0 && ck == 0 ? 1 : 0;

fn evo_ex_div(dp: int, io: int, rz: int) -> int =
  dp == 0 ? 0
  : io != 0 ? 1
  : rz == 0 ? 2
  : 3;

fn evo_is_ar(ii: int, il: int, iv: int, ir: int, ao: int) -> int =
  ii != 0 && (il != 0 || iv != 0 || (ir != 0 && ao != 0)) ? 1 : 0;

fn evo_sym_rt(ok: int, idf: int, iix: int) -> int =
  ok == 1 ? 1
  : ok == 2 ? (idf != 0 ? 2 : iix != 0 ? 3 : 0)
  : ok == 3 ? 4
  : ok == 4 ? 5
  : 0;

fn evo_def_af(iix: int, idf: int, ia: int) -> int =
  iix == 0 && idf == 0 && ia != 0 ? 1 : 0;

fn evo_wrk_ok(w: int, c: int, mw: int) -> int =
  w <= mw && c <= mw - w ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_ref_q(a, b)
  : mode == 2 ? evo_ex_div(a, b, c)
  : mode == 3 ? evo_is_ar(a, b, c, d, e)
  : mode == 4 ? evo_sym_rt(a, b, c)
  : mode == 5 ? evo_def_af(a, b, c)
  : mode == 6 ? evo_wrk_ok(a, b, c)
  : 0;
