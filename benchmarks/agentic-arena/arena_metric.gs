// Canonical GS Standard Library: std/arena_metric (ABI v1)
// Pure-GS deterministic scorer contract for the Phase 5 54-task blind A/B arena.
// Measures:
//   - pass@1 rate in basis points (0..10000)
//   - token efficiency ratio in basis points (gs_tokens * 10000 / base_tokens)
//   - defect rate in basis points (0..10000)
//   - deterministic replay equality (build_ok == 1 && exec_ok == 1)
//   - minimum wave sample size (54 tasks * 4 languages * 3 models = 648 runs)
//
// Contract: 0 duplicate function names across std/*.gs, <=6 args per function, zero-libc pure-GS.
//
// Error codes (fail-closed):
//   0   = OK
//   101 = invalid task count / pass count (expected 1..54, 0 <= passed <= total)
//   102 = invalid token count (expected > 0)
//   103 = invalid defect count (expected 0 <= defects <= total)
//   104 = deterministic replay mismatch (build_ok != 1 or exec_ok != 1)
//   105 = invalid wave / sample size (tasks < 54, langs < 4, models < 3, or runs < tasks*langs*models)
//   106 = strict pass violation (passed < total or defects > 0)
//   201 = unknown op

/// Computes pass@1 accuracy rate in basis points (0..10000).
fn std_arena_metric_pass_at_1_bp(passed: int, total: int) -> int =
  ((total <= 0) || (passed < 0) || (passed > total)) ? -1 :
  (passed * 10000) / total;

/// Computes GS-to-baseline token ratio in basis points.
fn std_arena_metric_token_ratio_bp(gs_tokens: int, base_tokens: int) -> int =
  ((gs_tokens <= 0) || (base_tokens <= 0)) ? -1 :
  (gs_tokens * 10000) / base_tokens;

/// Computes defect rate in basis points across total benchmark runs.
fn std_arena_metric_defect_rate_bp(defects: int, total_runs: int) -> int =
  ((total_runs <= 0) || (defects < 0) || (defects > total_runs)) ? -1 :
  (defects * 10000) / total_runs;

/// Returns 1 when both deterministic build and execution replay checks succeed.
fn std_arena_metric_det_replay_ok(build_ok: int, exec_ok: int) -> int =
  ((build_ok == 1) && (exec_ok == 1)) ? 1 : 0;

/// Calculates minimum required run count for tasks, languages, and models.
fn std_arena_metric_min_wave_runs(tasks: int, langs: int, models: int) -> int =
  ((tasks <= 0) || (langs <= 0) || (models <= 0)) ? -1 :
  tasks * langs * models;

/// Validates that actual wave run count meets the minimum matrix requirement.
fn std_arena_metric_check_wave(tasks: int, langs: int, models: int, actual_runs: int) -> int =
  (tasks < 54) ? 101 :
  ((langs < 4) || (models < 3) || (actual_runs < (tasks * langs * models))) ? 105 : 0;

/// Validates positive GS and baseline token counts for ratio scoring.
fn std_arena_metric_validate_tokens(gs_tokens: int, base_tokens: int) -> int =
  ((gs_tokens <= 0) || (base_tokens <= 0)) ? 102 : 0;

/// Validates pass/total counts, defects, and deterministic replay flags.
fn std_arena_metric_validate_run(passed: int, total: int, defects: int, det_build: int, det_exec: int) -> int =
  ((total <= 0) || (total > 54) || (passed < 0) || (passed > total)) ? 101 :
  ((defects < 0) || (defects > total)) ? 103 :
  ((det_build != 1) || (det_exec != 1)) ? 104 : 0;

/// Computes strict arena score requiring zero defects and full deterministic replay.
fn std_arena_metric_score_strict(passed: int, total: int, defects: int, det_build: int, det_exec: int) -> int =
  let base_err = std_arena_metric_validate_run(passed, total, defects, det_build, det_exec) in
  (base_err != 0) ? base_err :
  ((passed < total) || (defects > 0)) ? 106 : 0;

// Returns 1 if GS uses fewer tokens, 0 if tie, 2 if baseline uses fewer tokens, -1 if invalid.
/// Determines token efficiency winner between GS and baseline token counts.
fn std_arena_metric_efficiency_winner(gs_tokens: int, base_tokens: int) -> int =
  ((gs_tokens <= 0) || (base_tokens <= 0)) ? -1 :
  (gs_tokens < base_tokens) ? 1 :
  (gs_tokens == base_tokens) ? 0 : 2;

// CLI / ABI v1 entrypoint (<=6 args):
//   op=0: validate_run(passed, total, defects, det_build, det_exec)
//   op=1: pass_at_1_bp(passed, total)
//   op=2: token_ratio_bp(gs_tokens, base_tokens)
//   op=3: defect_rate_bp(defects, total_runs)
//   op=4: det_replay_ok(build_ok, exec_ok)
//   op=5: min_wave_runs(tasks, langs, models)
//   op=6: check_wave(tasks, langs, models, actual_runs)
//   op=7: validate_tokens(gs_tokens, base_tokens)
//   op=8: score_strict(passed, total, defects, det_build, det_exec)
//   op=9: efficiency_winner(gs_tokens, base_tokens)
/// CLI entry point dispatching arena metric computation and validation ops.
fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? std_arena_metric_validate_run(a, b, c, d, e) :
  (op == 1) ? std_arena_metric_pass_at_1_bp(a, b) :
  (op == 2) ? std_arena_metric_token_ratio_bp(a, b) :
  (op == 3) ? std_arena_metric_defect_rate_bp(a, b) :
  (op == 4) ? std_arena_metric_det_replay_ok(a, b) :
  (op == 5) ? std_arena_metric_min_wave_runs(a, b, c) :
  (op == 6) ? std_arena_metric_check_wave(a, b, c, d) :
  (op == 7) ? std_arena_metric_validate_tokens(a, b) :
  (op == 8) ? std_arena_metric_score_strict(a, b, c, d, e) :
  (op == 9) ? std_arena_metric_efficiency_winner(a, b) : 201;
