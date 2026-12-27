// Pure-GS zero-libc Blind Agent Arena v1 launcher contract (outside std/).
// Frame ABI (<8q -> <q):
//   a0 = api_key_present (0 or 1; never logs/stores secret material)
//   a1 = baseline_tasks_count (require >= 30)
//   a2 = v2_corpus_count (require >= 1000)
//   a3 = panel_size (require == 52)
//   a4 = arms_count (require == 5)
//   a5 = parity_checksum (require == 809134000)
//   a6 = std_modules_count (require <= 120)
//   a7 = tracked_files_count (require <= 800)
// Returns:
//   0   = READY_TO_LAUNCH (external LLM run permitted)
//   201 = UNCONFIGURED_NO_API_KEY (fail-closed)
//   202 = BASELINE_TASKS_REGRESSION
//   203 = V2_CORPUS_REGRESSION
//   204 = PANEL_SIZE_MISMATCH
//   205 = ARMS_COUNT_MISMATCH
//   206 = PARITY_CHECKSUM_DRIFT
//   207 = STD_BUDGET_EXCEEDED
//   208 = TRACKED_FILES_BUDGET_EXCEEDED
/// Evaluate blind arena launch readiness from corpus, panel, arm, and checksum metrics.
fn w32_blind_aren_2_solve(api_key_present:int, baseline_tasks:int, v2_corpus:int, panel_size:int, arms_count:int, checksum:int, std_count:int, tracked_count:int) -> int =
  api_key_present != 1 ? 201 :
  baseline_tasks < 30 ? 202 :
  v2_corpus < 1000 ? 203 :
  panel_size != 52 ? 204 :
  arms_count != 5 ? 205 :
  checksum != 809134000 ? 206 :
  std_count > 120 ? 207 :
  tracked_count > 800 ? 208 :
  0;
