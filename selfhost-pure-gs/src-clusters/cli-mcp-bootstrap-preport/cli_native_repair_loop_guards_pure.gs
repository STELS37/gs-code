// Pure-GS extraction: src/cli.mjs:20126-20225 (synthesizeSites loop outcome, repair budgets, telemetry signal, brief mode & sample admission guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn synth_loop_outcome(samples_grew: int, goal_proven: int, unresolved_count: int, accepted: int) -> int =
  samples_grew == 1 ? 0 :
  goal_proven == 0 ? 1 :
  unresolved_count > 0 ? 2 :
  accepted == 0 ? 3 : 4;

fn repair_budgets_guard(c_valid: int, st_valid: int, i_safe: int, i_val: int, constr_valid: int) -> int =
  c_valid == 0 ? 1 :
  st_valid == 0 ? 2 :
  (i_safe == 0 || i_val < 1 || i_val > 64) ? 3 :
  constr_valid == 0 ? 4 : 0;

fn repair_signal_code(is_no_sol: int, is_not_est: int, has_samples_or_unk: int, is_sol: int, attempts_len: int) -> int =
  is_no_sol == 1 ? 1 :
  (is_not_est == 1 && has_samples_or_unk == 1) ? 2 :
  (is_sol == 1 && attempts_len > 1) ? 3 : 0;

fn repair_brief_mode(brief: int, already_achieved: int, prog_proven: int, is_sol: int, has_proof: int) -> int =
  brief == 0 ? 0 :
  (already_achieved == 1 && prog_proven == 1) ? 1 :
  (is_sol == 1 && has_proof == 1) ? 2 : 0;

fn repair_sample_add_ok(is_contract: int, prev_proven: int) -> int =
  (is_contract == 0 || prev_proven == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? synth_loop_outcome(a, b, c, d) :
  op == 1 ? repair_budgets_guard(a, b, c, d, e) :
  op == 2 ? repair_signal_code(a, b, c, d, e) :
  op == 3 ? repair_brief_mode(a, b, c, d, e) :
  op == 4 ? repair_sample_add_ok(a, b) : 9;
