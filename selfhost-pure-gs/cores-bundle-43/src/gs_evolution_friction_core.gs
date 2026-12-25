// Pure-GS evolution-friction validation, classification, filtering & ranking core
// Extracted from gs-code/src/evolution-friction.mjs (9,606 B, 156 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Friction codes (0..12):
//   0: contract-undecided       (area=0 proof,    metrics=3)
//   1: behavior-undecided       (area=0 proof,    metrics=3)
//   2: goal-undecided           (area=0 proof,    metrics=3)
//   3: candidate-budget         (area=1 agent,    metrics=4)
//   4: topology-budget          (area=1 agent,    metrics=3)
//   5: occurrence-deferred      (area=2 compiler, metrics=3)
//   6: goal-body-deferred       (area=2 compiler, metrics=3)
//   7: iteration-budget         (area=1 agent,    metrics=3)
//   8: repair-space-miss        (area=1 agent,    metrics=3)
//   9: repair-undecided         (area=1 agent,    metrics=3)
//  10: synthesis-undecided      (area=1 agent,    metrics=3)
//  11: repair-search-work       (area=1 agent,    metrics=4)
//  12: synthesis-iteration-work (area=1 agent,    metrics=3)
//
// Friction stages (0..5):
//   0: initial-check, 1: preview, 2: repair, 3: synthesis, 4: merge, 5: refresh

fn ef_code_valid(code: int) -> int =
  (code >= 0) ? ((code <= 12) ? 1 : 0) : 0;

fn ef_stage_valid(stage: int) -> int =
  (stage >= 0) ? ((stage <= 5) ? 1 : 0) : 0;

fn ef_code_area(code: int) -> int =
  (ef_code_valid(code) == 0) ? (0 - 1) :
    ((code <= 2) ? 0 :
      ((code == 5) ? 2 :
        ((code == 6) ? 2 : 1)));

fn ef_code_metrics_count(code: int) -> int =
  (ef_code_valid(code) == 0) ? (0 - 1) :
    ((code == 3) ? 4 :
      ((code == 11) ? 4 : 3));

fn ef_hex64_ok(len: int, bad_chars: int) -> int =
  (len == 64) ? ((bad_chars == 0) ? 1 : 0) : 0;

fn ef_count_ok(val: int, max_val: int) -> int =
  (val >= 0) ? ((val <= max_val) ? 1 : 0) : 0;

fn ef_event_valid(stage: int, code: int, case_len: int, case_bad: int, fact_bad: int) -> int =
  (ef_stage_valid(stage) == 0) ? 0 :
    ((ef_code_valid(code) == 0) ? 0 :
      ((ef_hex64_ok(case_len, case_bad) == 0) ? 0 :
        ((fact_bad == 0) ? 1 : 0)));

fn ef_body_valid(stage: int, code: int, case_ok: int, prop_ok: int, eval_ok: int, fact_bad: int) -> int =
  (ef_stage_valid(stage) == 0) ? 0 :
    ((ef_code_valid(code) == 0) ? 0 :
      ((case_ok == 0) ? 0 :
        ((prop_ok == 0) ? 0 :
          ((eval_ok == 0) ? 0 :
            ((fact_bad == 0) ? 1 : 0)))));

fn ef_request_valid(has_code: int, code: int, current_only: int, offset_ok: int, limit_ok: int) -> int =
  (has_code == 1) ?
    ((ef_code_valid(code) == 0) ? 0 :
      ((current_only > 1) ? 0 :
        ((offset_ok == 0) ? 0 :
          ((limit_ok == 0) ? 0 : 1)))) :
    ((has_code == 0) ?
      ((current_only > 1) ? 0 :
        ((offset_ok == 0) ? 0 :
          ((limit_ok == 0) ? 0 : 1))) : 0);

fn ef_case_mode(has_goals: int) -> int =
  (has_goals == 1) ? 1 : 0;

fn ef_emit_action(seen_already: int, inserted: int) -> int =
  (seen_already == 1) ? 2 :
    ((inserted == 1) ? 1 : 2);

fn ef_proofs_should_emit(is_array: int, unknown_count: int) -> int =
  (is_array == 1) ? ((unknown_count > 0) ? 1 : 0) : 0;

fn ef_record_match(filter_has_code: int, filter_code: int, rec_code: int, current_only: int, is_current: int) -> int =
  (filter_has_code == 1) ?
    ((rec_code != filter_code) ? 0 :
      ((current_only == 1) ? ((is_current == 1) ? 1 : 0) : 1)) :
    ((current_only == 1) ? ((is_current == 1) ? 1 : 0) : 1);

fn ef_lead_cmp(a_cur: int, a_dist: int, a_code: int, b_cur: int, b_dist: int, b_code: int) -> int =
  (b_cur < a_cur) ? (0 - 1) :
    ((b_cur > a_cur) ? 1 :
      ((b_dist < a_dist) ? (0 - 1) :
        ((b_dist > a_dist) ? 1 :
          ((a_code < b_code) ? (0 - 1) :
            ((a_code > b_code) ? 1 : 0)))));

fn ef_slice_len(total: int, offset: int, limit: int) -> int =
  (offset >= total) ? 0 :
    (((total - offset) < limit) ? (total - offset) : limit);

fn ef_remaining(total: int, offset: int, limit: int) -> int =
  ((total - offset - ef_slice_len(total, offset, limit)) > 0) ?
    (total - offset - ef_slice_len(total, offset, limit)) : 0;

fn ef_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 0) ? ef_code_valid(a) :
    ((op == 1) ? ef_stage_valid(a) :
      ((op == 2) ? ef_code_area(a) :
        ((op == 3) ? ef_code_metrics_count(a) :
          ((op == 4) ? ef_hex64_ok(a, b) :
            ((op == 5) ? ef_count_ok(a, b) :
              ((op == 6) ? ef_event_valid(a, b, c, d, e) :
                ef_body_valid(a, b, c, d, e, f)))))));

fn ef_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  (op == 8) ? ef_request_valid(a, b, c, d, e) :
    ((op == 9) ? ef_case_mode(a) :
      ((op == 10) ? ef_emit_action(a, b) :
        ((op == 11) ? ef_proofs_should_emit(a, b) :
          ((op == 12) ? ef_record_match(a, b, c, d, e) :
            ((op == 13) ? ef_lead_cmp(a, b, c, d, e, f) :
              ((op == 14) ? ef_slice_len(a, b, c) :
                ((op == 15) ? ef_remaining(a, b, c) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? ef_dispatch_lo(op, a, b, c, d, e, f) : ef_dispatch_hi(op, a, b, c, d, e, f);
