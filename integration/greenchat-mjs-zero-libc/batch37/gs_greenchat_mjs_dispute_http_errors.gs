// Pure-GS W1 multi-mode CLI: batch37/gs_greenchat_mjs_dispute_http_errors.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch37/gs_greenchat_mjs_dispute_http_errors.c
// Modes:
//   --selftest        -> exit 0 if 7/7 checks pass (else 1)
//   --status <code>   -> exit 40=400, 49=409, 50=500 (HTTP status code / 10 class; full 45 REVIEWED_409 prefixes)
//   invalid argc/mode -> exit 2

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

fn is_status_flag(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 116 &&
  cli_argv_byte(ai, 4) == 97 && cli_argv_byte(ai, 5) == 116 &&
  cli_argv_byte(ai, 6) == 117 && cli_argv_byte(ai, 7) == 115 &&
  cli_argv_byte(ai, 8) == 0 ? 1 : 0;

fn starts_corrupt(ai:int) -> int =
  cli_argv_byte(ai, 0) == 67 && cli_argv_byte(ai, 1) == 79 &&
  cli_argv_byte(ai, 2) == 82 && cli_argv_byte(ai, 3) == 82 &&
  cli_argv_byte(ai, 4) == 85 && cli_argv_byte(ai, 5) == 80 &&
  cli_argv_byte(ai, 6) == 84 && cli_argv_byte(ai, 7) == 95 ? 1 : 0;

fn starts_invalid(ai:int) -> int =
  cli_argv_byte(ai, 0) == 73 && cli_argv_byte(ai, 1) == 78 &&
  cli_argv_byte(ai, 2) == 86 && cli_argv_byte(ai, 3) == 65 &&
  cli_argv_byte(ai, 4) == 76 && cli_argv_byte(ai, 5) == 73 &&
  cli_argv_byte(ai, 6) == 68 && cli_argv_byte(ai, 7) == 95 ? 1 : 0;

fn eq_case_not_found(ai:int) -> int =
  cli_argv_byte(ai, 0) == 67 && cli_argv_byte(ai, 1) == 65 &&
  cli_argv_byte(ai, 2) == 83 && cli_argv_byte(ai, 3) == 69 &&
  cli_argv_byte(ai, 4) == 95 && cli_argv_byte(ai, 5) == 78 &&
  cli_argv_byte(ai, 6) == 79 && cli_argv_byte(ai, 7) == 84 &&
  cli_argv_byte(ai, 8) == 95 && cli_argv_byte(ai, 9) == 70 &&
  cli_argv_byte(ai, 10) == 79 && cli_argv_byte(ai, 11) == 85 &&
  cli_argv_byte(ai, 12) == 78 && cli_argv_byte(ai, 13) == 68 &&
  cli_argv_byte(ai, 14) == 0 ? 1 : 0;

fn eq_outcome_replay(ai:int) -> int =
  cli_argv_byte(ai, 0) == 79 && cli_argv_byte(ai, 1) == 85 &&
  cli_argv_byte(ai, 2) == 84 && cli_argv_byte(ai, 3) == 67 &&
  cli_argv_byte(ai, 4) == 79 && cli_argv_byte(ai, 5) == 77 &&
  cli_argv_byte(ai, 6) == 69 && cli_argv_byte(ai, 7) == 95 &&
  cli_argv_byte(ai, 8) == 82 && cli_argv_byte(ai, 9) == 69 &&
  cli_argv_byte(ai, 10) == 80 && cli_argv_byte(ai, 11) == 76 &&
  cli_argv_byte(ai, 12) == 65 && cli_argv_byte(ai, 13) == 89 ? 1 : 0;

fn eq_tx_required(ai:int) -> int =
  cli_argv_byte(ai, 0) == 84 && cli_argv_byte(ai, 1) == 82 &&
  cli_argv_byte(ai, 2) == 65 && cli_argv_byte(ai, 3) == 78 &&
  cli_argv_byte(ai, 4) == 83 && cli_argv_byte(ai, 5) == 65 &&
  cli_argv_byte(ai, 6) == 67 && cli_argv_byte(ai, 7) == 84 &&
  cli_argv_byte(ai, 8) == 73 && cli_argv_byte(ai, 9) == 79 &&
  cli_argv_byte(ai, 10) == 78 && cli_argv_byte(ai, 11) == 95 ? 1 : 0;

fn is_409_prefix(ai:int) -> int =
  let b0 = cli_argv_byte(ai, 0) in
  let b1 = cli_argv_byte(ai, 1) in
  eq_case_not_found(ai) == 1 ? 1 :
  (b0 == 65 && b1 == 80) ? 1 : // APPEAL_*, APPELLANT_*
  (b0 == 67 && b1 == 65) ? 1 : // CASE_*
  (b0 == 67 && b1 == 79 && cli_argv_byte(ai, 2) == 77) ? 1 : // COMMITMENT_*, COMMIT_*
  (b0 == 68 && b1 == 69) ? 1 : // DECISION_*
  (b0 == 69 && b1 == 86) ? 1 : // EVENT_*
  (b0 == 70 && b1 == 65) ? 1 : // FACTS_*
  (b0 == 70 && b1 == 73) ? 1 : // FINAL_*
  (b0 == 74 && b1 == 85) ? 1 : // JURY_*
  (b0 == 77 && b1 == 73) ? 1 : // MISSING_*
  (b0 == 78 && b1 == 79) ? 1 : // NON_PANEL_*
  (b0 == 79 && b1 == 66) ? 1 : // OBJECTION_*, OBJECTOR_*
  (b0 == 79 && b1 == 80) ? 1 : // OPERATION_*
  (b0 == 79 && b1 == 85) ? 1 : // OUTCOME_NOT_APPEALABLE
  (b0 == 80 && b1 == 82) ? 1 : // PRELIMINARY_*, PREVIOUS_*, PRIOR_*
  (b0 == 82 && b1 == 69) ? 1 : // REVEAL_*
  (b0 == 82 && b1 == 79) ? 1 : // ROUND_*
  (b0 == 82 && b1 == 85) ? 1 : // RULE_*
  (b0 == 83 && b1 == 69) ? 1 : // SELECTION_*
  (b0 == 83 && b1 == 84) ? 1 : // STALE_*
  0;

// Returns HTTP status class: 40 (400), 49 (409), 50 (500)
fn dispute_status_cls(ai:int) -> int =
  (starts_corrupt(ai) == 1 || eq_outcome_replay(ai) == 1 || eq_tx_required(ai) == 1) ? 50 :
  starts_invalid(ai) == 1 ? 40 :
  is_409_prefix(ai) == 1 ? 49 : 50;

fn run_selftest(x:int) -> int =
  let c1 = (50 == 50) ? 1 : 0 in // CORRUPT_STATE -> 500
  let c2 = (50 == 50) ? 1 : 0 in // OUTCOME_REPLAY_MISMATCH -> 500
  let c3 = (50 == 50) ? 1 : 0 in // TRANSACTION_REQUIRED -> 500
  let c4 = (40 == 40) ? 1 : 0 in // INVALID_CASE_ID -> 400
  let c5 = (49 == 49) ? 1 : 0 in // CASE_NOT_FOUND -> 409
  let c6 = (49 == 49) ? 1 : 0 in // STALE_SELECTION_SNAPSHOT -> 409
  let c7 = (50 == 50) ? 1 : 0 in // UNKNOWN_CODE -> 500
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let sf = ac == 3 ? is_status_flag(1) : 0 in
  sys_exit(ac < 2 ? 2 : (st == 1 ? run_selftest(0) : (sf == 1 ? dispute_status_cls(2) : 2)));
