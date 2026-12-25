fn et_min(x: int, y: int) -> int =
  (x < y) ? x : y;

fn et_max(x: int, y: int) -> int =
  (x > y) ? x : y;

fn et_positive_ok(is_int: int, val: int) -> int =
  (is_int == 1) ? ((val >= 1) ? ((val <= 4294967295) ? 1 : 0) : 0) : 0;

fn et_max_iter_ok(is_int: int, val: int) -> int =
  (is_int == 1) ? ((val >= 1) ? ((val <= 64) ? 1 : 0) : 0) : 0;

fn et_budget_defaults_cands(has_cands: int, cands: int) -> int =
  (has_cands == 1) ? cands : 128;

fn et_budget_defaults_sites(has_sites: int, sites: int) -> int =
  (has_sites == 1) ? sites : 1;

fn et_budget_defaults_iters(has_iters: int, iters: int) -> int =
  (has_iters == 1) ? iters : 12;

fn et_budget_defaults_topo(has_topo: int, topo: int, max_cands: int) -> int =
  (has_topo == 1) ? topo : (max_cands * 128);

fn et_doubled(n: int) -> int =
  (n > 2147483647) ? 4294967295 : (n * 2);

fn et_signal_gate(stage_repair: int, has_cand_b: int, has_site_b: int, has_iter_b: int, has_topo_b: int) -> int =
  (stage_repair == 1) ?
    ((has_cand_b == 1) ?
      ((has_site_b == 1) ?
        ((has_iter_b == 1) ?
          ((has_topo_b == 1) ? 1 : 0)
        : 0)
      : 0)
    : 0)
  : 0;

fn et_alt_topo(code_id: int, topo: int, max_cands: int) -> int =
  (code_id == 1) ?
    et_max(et_doubled(topo), ((max_cands > 33554431) ? 4294967295 : (max_cands * 128)))
  : topo;

fn et_alt_cands(code_id: int, max_cands: int) -> int =
  (code_id == 2) ? et_doubled(max_cands) : max_cands;

fn et_alt_sites(code_id: int, max_sites: int) -> int =
  (code_id == 3) ? ((max_sites == 4294967295) ? 4294967295 : (max_sites + 1)) :
  (code_id == 1) ? max_sites :
  (code_id == 2) ? max_sites :
  et_max(max_sites, 2);

fn et_alt_iters(code_id: int, max_iters: int) -> int =
  (code_id >= 4) ? et_min(64, max_iters * 2) : max_iters;

fn et_alt_constructive(has_cons: int, cons_sites: int, alt_max_sites: int) -> int =
  (has_cons == 1) ? et_max(cons_sites, alt_max_sites) : 0;

fn et_case_hash_ok(has_signal: int, case_hash_eq: int) -> int =
  (has_signal == 0) ? 1 : ((case_hash_eq == 1) ? 1 : 0);

fn et_status_ok_for_solved(status_code: int) -> int =
  (status_code == 1) ? 1 : ((status_code == 2) ? 1 : 0);

fn et_solved(status_code: int, verdict_code: int) -> int =
  (et_status_ok_for_solved(status_code) == 1) ? ((verdict_code == 1) ? 1 : 0) : 0;

fn et_outcome(solved: int, status_code: int, verdict_code: int) -> int =
  (solved == 1) ? 2 :
  (status_code == 3) ? 0 :
  ((et_status_ok_for_solved(status_code) == 1) ? ((verdict_code == 2) ? 0 : 1) : 1);

fn et_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? et_positive_ok(a, b) :
  (op == 1) ? et_max_iter_ok(a, b) :
  (op == 2) ? et_budget_defaults_cands(a, b) :
  (op == 3) ? et_budget_defaults_sites(a, b) :
  (op == 4) ? et_budget_defaults_iters(a, b) :
  (op == 5) ? et_budget_defaults_topo(a, b, c) :
  (op == 6) ? et_doubled(a) :
  (op == 7) ? et_signal_gate(a, b, c, d, e) :
  (0 - 1);

fn et_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? et_alt_topo(a, b, c) :
  (op == 9) ? et_alt_cands(a, b) :
  (op == 10) ? et_alt_sites(a, b) :
  (op == 11) ? et_alt_iters(a, b) :
  (op == 12) ? et_alt_constructive(a, b, c) :
  (op == 13) ? et_case_hash_ok(a, b) :
  (op == 14) ? et_solved(a, b) :
  (op == 15) ? et_outcome(a, b, c) :
  (0 - 1);

fn et_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? et_dispatch_lo(op, a, b, c, d, e, f, g) :
    et_dispatch_hi(op, a, b, c, d, e, f, g);
