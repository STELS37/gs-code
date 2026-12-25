// Pure-GS zero-libc replacement of gs_greenchat_capital_risk_gates.c (batch4)
fn eval_cap_mask(
  liab: int, prov_elig: int, strat_elig: int, prov_ready: int, strat_ready: int,
  ev_fresh: int, rec_ok: int, prov_exp: int, cur_dep: int,
  risk_class: int, risk_score: int, alloc_nano: int, asset_match: int
) -> int =
  (asset_match != 1) ? -1 :
  let m0 = (liab == 0) ? 1 : 0 in
  let m1 = (prov_elig != 1) ? 2 : 0 in
  let m2 = (strat_elig != 1) ? 4 : 0 in
  let m3 = (prov_ready != 1) ? 8 : 0 in
  let m4 = (strat_ready != 1) ? 16 : 0 in
  let m5 = (ev_fresh != 1) ? 32 : 0 in
  let m6 = (rec_ok != 1) ? 64 : 0 in
  let m7 = (prov_exp > cur_dep) ? 128 : 0 in
  let m12 = (risk_class >= 4) ? 4096 : 0 in
  let m13 = (risk_class == 3) ? 8192 : 0 in
  let m14 = (risk_score > 40) ? 16384 : 0 in
  let m16 = (alloc_nano > 100000) ? 65536 : 0 in
  m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7 + m12 + m13 + m14 + m16;

fn gs_greenchat_capital_risk_gates_main() -> int =
  let ok =
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 1, 50000, 100000, 1, 25, 50000, 1) == 0) ? 1 : 0) +
    ((eval_cap_mask(0, 1, 1, 1, 1, 1, 1, 50000, 100000, 1, 25, 50000, 1) >= 1) ? 1 : 0) +
    ((eval_cap_mask(1000000, 0, 1, 1, 1, 1, 1, 50000, 100000, 1, 25, 50000, 1) == 2) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 0, 1, 1, 1, 1, 50000, 100000, 1, 25, 50000, 1) == 4) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 0, 1, 1, 1, 50000, 100000, 1, 25, 50000, 1) == 8) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 0, 1, 1, 50000, 100000, 1, 25, 50000, 1) == 16) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 0, 1, 50000, 100000, 1, 25, 50000, 1) == 32) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 0, 50000, 100000, 1, 25, 50000, 1) == 64) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 1, 110000, 100000, 1, 25, 50000, 1) == 128) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 1, 50000, 100000, 4, 25, 50000, 1) == 4096) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 1, 50000, 100000, 3, 25, 50000, 1) == 8192) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 1, 50000, 100000, 1, 41, 50000, 1) == 16384) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 1, 50000, 100000, 1, 25, 100001, 1) == 65536) ? 1 : 0) +
    ((eval_cap_mask(1000000, 1, 1, 1, 1, 1, 1, 50000, 100000, 1, 25, 50000, 0) == -1) ? 1 : 0)
  in
  (ok == 14) ? 0 : 1;
