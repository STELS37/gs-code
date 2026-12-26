// evo_owned_batch_guards_pure.gs — src/evolution.mjs:17546-17645
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: group_exec_route(has_group, can_exec, failed) -> 1=execute, 0=fallback
// mode 2: owned_batch_admit(multi, pw_dem, dense_f, pw_cand, fanout_f, alg_dem, joint) -> 1/0
// mode 3: plan_batch_cut_route(has_fn, res_ok, has_batch_cut) -> 1=owned, 0=ordinary
// mode 4: fallback_requests(req_len, consumers) -> req_len - consumers
// mode 5: builder_immutable(is_frozen, has_total_call) -> 1/0
// mode 6: builder_guard_branch(is_if, no_is_prefix, yes_is_prefix) -> 1=true, 2=false, 3=plain
fn evo_group_exec(has_g: int, can_e: int, failed: int) -> int =
  has_g != 0 && can_e != 0 && failed == 0 ? 1 : 0;

fn evo_batch_admit(multi: int, pw_d: int, dense_f: int, pw_c: int, fan_f: int, alg_d: int, joint: int) -> int =
  multi != 0 || ((pw_d != 0 || dense_f != 0) && pw_c != 0) || (dense_f != 0 && fan_f != 0 && alg_d != 0 && joint != 0) ? 1 : 0;

fn evo_batch_cut_route(has_fn: int, res_ok: int, has_cut: int) -> int =
  has_fn != 0 && res_ok != 0 && has_cut != 0 ? 1 : 0;

fn evo_fallback_reqs(req_len: int, consumers: int) -> int =
  req_len - consumers;

fn evo_builder_imm(is_frozen: int, has_total: int) -> int =
  is_frozen != 0 && has_total == 0 ? 1 : 0;

fn evo_guard_branch(is_if: int, no_pref: int, yes_pref: int) -> int =
  is_if == 0 ? 3
  : no_pref != 0 ? 1
  : yes_pref != 0 ? 2
  : 3;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_group_exec(a, b, c)
  : mode == 2 ? evo_batch_admit(a, b, c, d, e, f, g)
  : mode == 3 ? evo_batch_cut_route(a, b, c)
  : mode == 4 ? evo_fallback_reqs(a, b)
  : mode == 5 ? evo_builder_imm(a, b)
  : mode == 6 ? evo_guard_branch(a, b, c)
  : 0;
