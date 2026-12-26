// evo_multi_graph_stage_guards_pure.gs — src/evolution.mjs:18046-18145
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: invoke_eligible(work, res_ints, has_req, is_total) -> 1/0
// mode 2: stage_admit_ok(work, params_ok, deps_len, bad_dep, bad_sc) -> 1/0
// mode 3: demand_req_ok(has_fn, is_total, res_ok, params_ok) -> 1/0
// mode 4: graph_cost_admit(alg_only, uses, multi, allow_pw, iters, copies) -> 1/0
// mode 5: exec_cache_evict(cache_size) -> 1/0 (size >= 8)
// mode 6: stage_owner_match(seed_is_var, owner_match) -> 1/0
fn evo_inv_ok(w: int, ri: int, hr: int, tot: int) -> int =
  w <= 8192 && ri != 0 && hr == 0 && tot != 0 ? 1 : 0;

fn evo_stg_ok(w: int, pok: int, dlen: int, bdep: int, bsc: int) -> int =
  w <= 8192 && pok != 0 && dlen > 0 && bdep == 0 && bsc == 0 ? 1 : 0;

fn evo_req_ok(hf: int, tot: int, rok: int, pok: int) -> int =
  hf != 0 && tot != 0 && rok != 0 && pok != 0 ? 1 : 0;

fn evo_cost_ok(alg: int, uses: int, multi: int, apw: int, iters: int, copies: int) -> int =
  alg != 0 ? 1
  : uses == 0 || (multi == 0 && apw == 0) ? 0
  : apw != 0 ? (iters >= 64 ? 1 : 0)
  : (iters >= 2048 || (iters >= 64 && copies >= 131072) ? 1 : 0);

fn evo_evict(sz: int) -> int =
  sz >= 8 ? 1 : 0;

fn evo_own_m(sv: int, om: int) -> int =
  sv != 0 && om != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_inv_ok(a, b, c, d)
  : mode == 2 ? evo_stg_ok(a, b, c, d, e)
  : mode == 3 ? evo_req_ok(a, b, c, d)
  : mode == 4 ? evo_cost_ok(a, b, c, d, e, f)
  : mode == 5 ? evo_evict(a)
  : mode == 6 ? evo_own_m(a, b)
  : 0;
