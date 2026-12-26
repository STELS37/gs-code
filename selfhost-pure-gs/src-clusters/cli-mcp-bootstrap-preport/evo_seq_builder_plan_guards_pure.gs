// evo_seq_builder_plan_guards_pure.gs — src/evolution.mjs:17646-17745
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: sbp_kind(is_prefix, is_concat, is_ints_lit, second_len, is_set, has_third) -> 1=append, 2=set, 0=reject
// mode 2: sbp_inline_ok(indexed_reads, work, seen_size) -> 1/0 (work <= 4*seen+16)
// mode 3: sbp_pure_step(is_native_inv, is_call, total_call) -> 1/0
// mode 4: sbp_concat_guard(has_fn, has_req, type_ok, seq_text, op_ok, pref_arg0, pref_in_roots) -> 1/0
// mode 5: sbp_append_plan(is_append, has_guard) -> 1/0
// mode 6: sbp_set_bounds(at, state_len) -> 1/0 (at < state_len)
// mode 7: sbp_fixed_len_elig(has_fn, res_ints, p0_ints, has_req) -> 1/0
fn evo_sbp_kind(is_pref: int, is_cat: int, is_lit: int, slen: int, is_set: int, has_3rd: int) -> int =
  is_pref == 0 ? 0
  : is_cat != 0 && is_lit != 0 && slen > 0 ? 1
  : is_set != 0 && has_3rd != 0 ? 2
  : 0;

fn evo_sbp_inline(indexed: int, work: int, seen: int) -> int =
  indexed != 0 && work <= 4 * seen + 16 ? 1 : 0;

fn evo_sbp_pure_step(is_nat: int, is_call: int, tot_call: int) -> int =
  is_nat != 0 && (is_call == 0 || tot_call == 0) ? 0 : 1;

fn evo_sbp_concat_ok(has_fn: int, has_req: int, type_ok: int, seq_txt: int, op_ok: int, pref0: int, pref_root: int) -> int =
  has_fn != 0 && has_req == 0 && type_ok != 0 && seq_txt != 0 && op_ok != 0 && pref0 != 0 && pref_root == 0 ? 1 : 0;

fn evo_sbp_append_ok(is_app: int, has_g: int) -> int =
  is_app != 0 && has_g == 0 ? 1 : 0;

fn evo_sbp_set_bounds(at: int, slen: int) -> int =
  at < slen ? 1 : 0;

fn evo_sbp_fixed_elig(has_fn: int, res_i: int, p0_i: int, has_req: int) -> int =
  has_fn != 0 && res_i != 0 && p0_i != 0 && has_req == 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_sbp_kind(a, b, c, d, e, f)
  : mode == 2 ? evo_sbp_inline(a, b, c)
  : mode == 3 ? evo_sbp_pure_step(a, b, c)
  : mode == 4 ? evo_sbp_concat_ok(a, b, c, d, e, f, g)
  : mode == 5 ? evo_sbp_append_ok(a, b)
  : mode == 6 ? evo_sbp_set_bounds(a, b)
  : mode == 7 ? evo_sbp_fixed_elig(a, b, c, d)
  : 0;
