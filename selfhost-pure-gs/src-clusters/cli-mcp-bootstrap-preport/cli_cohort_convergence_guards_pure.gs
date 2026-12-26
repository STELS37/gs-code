// Pure-GS port of src/cli.mjs:22026-22125 (W251)
// Cohort policy certification, convergence option validation, briefing & retry-selection guards

fn certified_policy_gate(hash_match: int) -> int =
  hash_match != 0 ? 1 : 9101;

fn policy_source_mode(has_policy_module: int) -> int =
  has_policy_module != 0 ? 2 : 1;

fn search_option_gate(opt_kind: int, is_def: int, val: int) -> int =
  is_def == 0 ? 1 :
  opt_kind == 1 ? ((val >= 1 && val <= 64) ? 1 : 9301) :
  opt_kind == 2 ? (val >= 1 ? 1 : 9301) :
  opt_kind == 3 ? 1 :
  9302;

fn brief_convergence_gate(status_ok: int, proof_ok: int, has_compat: int, goals_ok: int, has_impact: int, unres_ok: int, unexp_ok: int) -> int =
  (status_ok != 0 && proof_ok != 0 && has_compat == 0 && goals_ok != 0 && has_impact != 0 && unres_ok != 0 && unexp_ok != 0) ? 1 : 0;

fn convergence_budget_gate(max_proposals: int, max_attempts: int) -> int =
  max_proposals < 1 ? 9501 :
  (max_attempts < 1 || max_attempts > 16) ? 9502 :
  1;

fn convergence_selection_status(count: int, max_proposals: int) -> int =
  count > max_proposals ? 2 :
  count == 0 ? 3 :
  1;

fn convergence_retry_gate(is_retry: int, attempts: int, max_attempts: int) -> int =
  (is_retry != 0 && attempts < max_attempts) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? certified_policy_gate(a1) :
  op == 2 ? policy_source_mode(a1) :
  op == 3 ? search_option_gate(a1, a2, a3) :
  op == 4 ? brief_convergence_gate(a1, a2, a3, a4, a5, a6, a7) :
  op == 5 ? convergence_budget_gate(a1, a2) :
  op == 6 ? convergence_selection_status(a1, a2) :
  op == 7 ? convergence_retry_gate(a1, a2, a3) :
  9999;
