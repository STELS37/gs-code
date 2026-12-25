// Pure-GS zero-libc port of src/mcp-stdio.mjs calibrateNativeTensorWeights guards (W66).
// Mirrors lines 1520-1580.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: violation_check(actual_null, actual, limit) -> 1 violated, 0 ok
//   mode=2: nonfinite_violation(mismatches) -> 1 violated, 0 ok
//   mode=3: candidate_status(unrep, weight_v, exec_eq, out_v) -> 0 accepted, 1 unrep, 2 weight-fail, 3 out-fail, 4 exec-mismatch
//   mode=4: should_select_candidate(accepted, cand_b, sel_b, has_packed, rel_cmp, key_cmp) -> 1 select, 0 keep
//   mode=5: fp32_storage_bytes(rows, cols) -> rows*cols*4 if both > 0 else 0
//   mode=6: effective_group_size(fmt_code, req_gs) -> for int4(1)/int8(2): req_gs>0 ? req_gs : 64; else req_gs

fn violation_check(actual_null:int, actual:int, limit:int) -> int =
  (actual_null != 0 || actual > limit) ? 1 : 0;

fn nonfinite_violation(mismatches:int) -> int =
  mismatches != 0 ? 1 : 0;

fn candidate_status(unrep:int, weight_v:int, exec_eq:int, out_v:int) -> int =
  unrep != 0 ? 1 :
  (weight_v != 0 ? 2 :
  (exec_eq == 0 ? 4 :
  (out_v != 0 ? 3 : 0)));

fn should_select_candidate(accepted:int, cand_b:int, sel_b:int, has_packed:int, rel_cmp:int, key_cmp:int) -> int =
  accepted == 0 ? 0 :
  (cand_b < sel_b ? 1 :
  ((has_packed != 0 && cand_b == sel_b && (rel_cmp < 0 || (rel_cmp == 0 && key_cmp < 0))) ? 1 : 0));

fn fp32_storage_bytes(rows:int, cols:int) -> int =
  (rows > 0 && cols > 0) ? (rows * cols * 4) : 0;

fn effective_group_size(fmt_code:int, req_gs:int) -> int =
  (fmt_code == 1 || fmt_code == 2) ? (req_gs > 0 ? req_gs : 64) : req_gs;

fn selftest() -> int =
  violation_check(1, 0, 10) != 1 ? 1 :
  (violation_check(0, 11, 10) != 1 ? 2 :
  (violation_check(0, 10, 10) != 0 ? 3 :
  (nonfinite_violation(0) != 0 ? 4 :
  (nonfinite_violation(2) != 1 ? 5 :
  (candidate_status(1, 0, 1, 0) != 1 ? 6 :
  (candidate_status(0, 1, 1, 0) != 2 ? 7 :
  (candidate_status(0, 0, 0, 0) != 4 ? 8 :
  (candidate_status(0, 0, 1, 1) != 3 ? 9 :
  (candidate_status(0, 0, 1, 0) != 0 ? 10 :
  (should_select_candidate(1, 512, 1024, 0, 0, 0) != 1 ? 11 :
  (should_select_candidate(1, 1024, 1024, 1, 0, -1) != 1 ? 12 :
  (fp32_storage_bytes(4, 8) != 128 ? 13 :
  (effective_group_size(1, 0) != 64 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? violation_check(a, b, c) :
  (mode == 2 ? nonfinite_violation(a) :
  (mode == 3 ? candidate_status(a, b, c, d) :
  (mode == 4 ? should_select_candidate(a, b, c, d, e, f) :
  (mode == 5 ? fp32_storage_bytes(a, b) :
  (mode == 6 ? effective_group_size(a, b) : -99))))));
