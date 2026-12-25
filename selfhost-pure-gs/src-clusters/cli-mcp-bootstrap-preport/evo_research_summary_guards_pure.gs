// Pure-GS zero-libc port of src/evolution.mjs summarizeResearch & proofs guards (W69).
// Mirrors lines 1963-2006.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: record_matches(code_set, code_eq, current_only, is_current) -> 1 keep, 0 skip
//   mode=2: lead_sort_cmp(a_cur, b_cur, a_dist, b_dist, a_code_cmp) -> -1, 0, or 1
//   mode=3: remaining_leads(total, offset, returned) -> max(0, total - offset - returned)
//   mode=4: is_unknown_status(status_code) -> 1 if unknown(1), 0 else
//   mode=5: should_emit_proof_friction(unknown_count) -> 1 if > 0, 0 else
//   mode=6: page_returned_count(total, offset, limit) -> slice length

fn record_matches(code_set:int, code_eq:int, current_only:int, is_current:int) -> int =
  ((code_set != 0 && code_eq == 0) || (current_only != 0 && is_current == 0)) ? 0 : 1;

fn lead_sort_cmp(a_cur:int, b_cur:int, a_dist:int, b_dist:int, a_code_cmp:int) -> int =
  a_cur != b_cur ? (b_cur > a_cur ? 1 : -1) :
  (a_dist != b_dist ? (b_dist > a_dist ? 1 : -1) :
  (a_code_cmp < 0 ? -1 : (a_code_cmp > 0 ? 1 : 0)));

fn remaining_leads(total:int, offset:int, returned:int) -> int =
  (total - offset - returned) > 0 ? (total - offset - returned) : 0;

fn is_unknown_status(status_code:int) -> int =
  status_code == 1 ? 1 : 0;

fn should_emit_proof_friction(unknown_count:int) -> int =
  unknown_count > 0 ? 1 : 0;

fn page_returned_count(total:int, offset:int, limit:int) -> int =
  (offset >= total || limit <= 0) ? 0 :
  ((total - offset) < limit ? (total - offset) : limit);

fn selftest() -> int =
  record_matches(1, 0, 0, 1) != 0 ? 1 :
  (record_matches(0, 0, 1, 0) != 0 ? 2 :
  (record_matches(1, 1, 1, 1) != 1 ? 3 :
  (lead_sort_cmp(5, 2, 1, 9, 1) != -1 ? 4 :
  (lead_sort_cmp(2, 5, 9, 1, -1) != 1 ? 5 :
  (lead_sort_cmp(3, 3, 4, 2, 1) != -1 ? 6 :
  (lead_sort_cmp(3, 3, 2, 2, -1) != -1 ? 7 :
  (remaining_leads(10, 4, 3) != 3 ? 8 :
  (remaining_leads(10, 8, 5) != 0 ? 9 :
  (is_unknown_status(1) != 1 ? 10 :
  (should_emit_proof_friction(0) != 0 ? 11 :
  (page_returned_count(10, 8, 5) != 2 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? record_matches(a, b, c, d) :
  (mode == 2 ? lead_sort_cmp(a, b, c, d, e) :
  (mode == 3 ? remaining_leads(a, b, c) :
  (mode == 4 ? is_unknown_status(a) :
  (mode == 5 ? should_emit_proof_friction(a) :
  (mode == 6 ? page_returned_count(a, b, c) : -99))))));
