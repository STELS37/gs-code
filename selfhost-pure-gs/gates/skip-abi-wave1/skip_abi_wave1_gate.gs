// GS-SKIP-ABI-WAVE1 Pure-GS Zero-Libc Gate
// Verifies the wave-1 high-arity skip-ABI contract (callee/direct 7..18,
// negative arity 19 rejection, dynamic ordinal shift resilience,
// import-resolution precondition check catching missing sibling imports like arena-ops.gs,
// zero-libc ELF64 invariants, double-build determinism, and synthetic sum correctness).
//
// Zero-libc Region ABI (stdin: i64 count=16 + 16 x i32 LE; stdout: 16 x i32 LE):
//   gs_driver_p3.elf --det-compile skip_abi_wave1_gate.gs skip_abi_wave1_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
//
// Input frame words (ints_get(buf, idx, 0)):
//   [0]  case_id          : unique positive test case identifier (> 0)
//   [1]  kind             : 1=callee, 2=direct, 3=real_selfhost, 4=shifted_ordinal
//   [2]  region_count     : number of region params (0..3)
//   [3]  scalar_count     : number of scalar params (0..18)
//   [4]  total_arity      : declared total arity (must equal region_count + scalar_count)
//   [5]  base_ordinal     : resolved ordinal before prepending dummy helpers (>= 0)
//   [6]  prepended_fns    : number of prepended dummy helpers (>= 0)
//   [7]  observed_ordinal : resolved ordinal after prepending dummy helpers
//   [8]  import_count     : number of import "..." declarations in target module
//   [9]  imports_copied   : number of imported sibling .gs files copied to temp dir
//   [10] dep_count        : number of explicit --dep modules provided
//   [11] needed_count     : DT_NEEDED count from ELF64 dynamic section (must be 0)
//   [12] interp_flag      : PT_INTERP present flag (must be 0)
//   [13] det_match        : 1 iff double-build SHA-256 hashes match
//   [14] expected_sum     : expected sum for synthetic 7..18 check (0 if non-synthetic)
//   [15] observed_sum     : observed sum from running compiled ELF64 (0 if non-synthetic)
//
// Output frame words (written in-place via ints_set):
//   [0] verdict          : 0=PASS, else exact violation code
//   [1] rule_id          : 0=OK, 1=case_meta, 2=arity_bounds, 3=ordinal_shift,
//                          4=import_missing, 5=zero_libc, 6=determinism, 7=sum_mismatch
//   [2] checks_passed    : count of checks passed (7 on full PASS)
//   [3] effective_arity  : region_count + scalar_count
//   [4] expected_ordinal : base_ordinal + prepended_fns
//   [5] missing_imports  : max(0, import_count - imports_copied - dep_count)
//   [6] case_id          : echoed case_id
//   [7] gate_magic       : 55101
//
// Violation codes:
//   0    : PASS
//   8101 : ERR_CASE_META_INVALID
//   8102 : VIOLATION_ARITY_BOUNDS
//   8103 : VIOLATION_ORDINAL_SHIFT
//   8104 : VIOLATION_IMPORT_MISSING
//   8105 : VIOLATION_NOT_ZERO_LIBC
//   8106 : VIOLATION_NON_DETERMINISTIC
//   8107 : VIOLATION_SUM_MISMATCH

fn w1_finish(
  buf: ints,
  verdict: int,
  rule_id: int,
  checks_passed: int,
  eff_arity: int,
  exp_ord: int,
  missing_imp: int,
  case_id: int
) -> ints =
  let buf = ints_set(buf, 0, verdict) in
  let buf = ints_set(buf, 1, rule_id) in
  let buf = ints_set(buf, 2, checks_passed) in
  let buf = ints_set(buf, 3, eff_arity) in
  let buf = ints_set(buf, 4, exp_ord) in
  let buf = ints_set(buf, 5, missing_imp) in
  let buf = ints_set(buf, 6, case_id) in
  ints_set(buf, 7, 55101);

fn w1_arity_ok(kind: int, reg_c: int, sc_c: int, total: int) -> int =
  let eff = reg_c + sc_c in
  (reg_c < 0 || reg_c > 3 || sc_c < 0 || sc_c > 18 || eff != total) ? 0 :
  ((kind == 1 || kind == 2) ? ((eff >= 7 && eff <= 18) ? 1 : 0) :
   ((eff >= 1 && eff <= 18) ? 1 : 0));

fn w1_sum_ok(kind: int, sc_c: int, exp_sum: int, obs_sum: int) -> int =
  (kind == 1 || kind == 2) ?
    (let tri = (sc_c * (sc_c + 1)) / 2 in
     (exp_sum == tri && obs_sum == exp_sum) ? 1 : 0) :
    ((obs_sum == exp_sum) ? 1 : 0);

fn skip_abi_wave1_gate_main(buf: ints) -> ints =
  let case_id = ints_get(buf, 0, 0) in
  let kind = ints_get(buf, 1, 0) in
  let reg_c = ints_get(buf, 2, 0) in
  let sc_c = ints_get(buf, 3, 0) in
  let total_a = ints_get(buf, 4, 0) in
  let base_ord = ints_get(buf, 5, 0) in
  let prep_fns = ints_get(buf, 6, 0) in
  let obs_ord = ints_get(buf, 7, 0) in
  let imp_c = ints_get(buf, 8, 0) in
  let imp_cp = ints_get(buf, 9, 0) in
  let dep_c = ints_get(buf, 10, 0) in
  let needed_c = ints_get(buf, 11, 0) in
  let interp_f = ints_get(buf, 12, 0) in
  let det_ok = ints_get(buf, 13, 0) in
  let exp_sum = ints_get(buf, 14, 0) in
  let obs_sum = ints_get(buf, 15, 0) in
  let eff_arity = reg_c + sc_c in
  let exp_ord = base_ord + prep_fns in
  let avail_imp = imp_cp + dep_c in
  let missing_imp = imp_c > avail_imp ? (imp_c - avail_imp) : 0 in
  let meta_ok = (case_id > 0 && kind >= 1 && kind <= 4 && base_ord >= 0 && prep_fns >= 0 && imp_c >= 0 && imp_cp >= 0 && dep_c >= 0) ? 1 : 0 in
  meta_ok == 0 ? w1_finish(buf, 8101, 1, 0, eff_arity, exp_ord, missing_imp, case_id) :
  (w1_arity_ok(kind, reg_c, sc_c, total_a) == 0 ? w1_finish(buf, 8102, 2, 1, eff_arity, exp_ord, missing_imp, case_id) :
  (obs_ord != exp_ord ? w1_finish(buf, 8103, 3, 2, eff_arity, exp_ord, missing_imp, case_id) :
  (missing_imp > 0 ? w1_finish(buf, 8104, 4, 3, eff_arity, exp_ord, missing_imp, case_id) :
  ((needed_c != 0 || interp_f != 0) ? w1_finish(buf, 8105, 5, 4, eff_arity, exp_ord, missing_imp, case_id) :
  (det_ok != 1 ? w1_finish(buf, 8106, 6, 5, eff_arity, exp_ord, missing_imp, case_id) :
  (w1_sum_ok(kind, sc_c, exp_sum, obs_sum) == 0 ? w1_finish(buf, 8107, 7, 6, eff_arity, exp_ord, missing_imp, case_id) :
   w1_finish(buf, 0, 0, 7, eff_arity, exp_ord, 0, case_id)))))));
