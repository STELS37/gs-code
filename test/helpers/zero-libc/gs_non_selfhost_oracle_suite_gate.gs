// Pure-GS zero-libc suite gate for all 6 P30-P35 non-selfhost oracles (C-FREEZE: zero C):
//   1. integration/native-app/zero-libc/native_app_model_invariants_gs.elf (selftest mode=8 -> 0,10)
//   2. integration/native-json/zero-libc/gs_integration_policy_logic_gs.elf (selftest mode=8 -> 0,10)
//   3. test/helpers/zero-libc/gs_test_helpers_oracle_gs.elf (selftest mode=6 -> 0,10)
//   4. bindings/gse4/zero-libc/gse4_bindings_oracle_gs.elf (selftest mode=9 -> 0,8)
//   5. benchmarks/agentic-arena/zero-libc/arena_policy_oracle_gs.elf (selftest mode=11 -> 0,10)
//   6. examples/zero-libc/ops_policy_oracle_gs.elf (selftest mode=7 -> 0,9)
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: evaluate_suite(n_elfs, o1_rc,o1_p, o2_rc,o2_p, o3_rc,o3_p,
//                          o4_rc,o4_p, o5_rc,o5_p, o6_rc,o6_p,
//                          zero_libc_ok, sha_ok, det_ok)
//           -> (0, 57) PASS | (3, fail_mask) FAIL-CLOSED
//   mode=1: selftest() -> (0, 6) | (1, passed)
//   default: (2, -1)

fn sg_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn sg_eval(
  n_elfs: int,
  r1: int, p1: int, r2: int, p2: int, r3: int, p3: int,
  r4: int, p4: int, r5: int, p5: int, r6: int, p6: int,
  zl: int, sh: int, dt: int
) -> int =
  let b0 = n_elfs == 6 ? 0 : 1 in
  let b1 = (r1 == 0 && p1 == 10) ? 0 : 2 in
  let b2 = (r2 == 0 && p2 == 10) ? 0 : 4 in
  let b3 = (r3 == 0 && p3 == 10) ? 0 : 8 in
  let b4 = (r4 == 0 && p4 == 8) ? 0 : 16 in
  let b5 = (r5 == 0 && p5 == 10) ? 0 : 32 in
  let b6 = (r6 == 0 && p6 == 9) ? 0 : 64 in
  let b7 = zl == 1 ? 0 : 128 in
  let b8 = sh == 1 ? 0 : 256 in
  let b9 = dt == 1 ? 0 : 512 in
  b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7 + b8 + b9;

fn gs_non_selfhost_oracle_suite_gate(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let m = sg_eval(
       ints_get(buf, 1, 0),
       ints_get(buf, 2, -1), ints_get(buf, 3, -1),
       ints_get(buf, 4, -1), ints_get(buf, 5, -1),
       ints_get(buf, 6, -1), ints_get(buf, 7, -1),
       ints_get(buf, 8, -1), ints_get(buf, 9, -1),
       ints_get(buf, 10, -1), ints_get(buf, 11, -1),
       ints_get(buf, 12, -1), ints_get(buf, 13, -1),
       ints_get(buf, 14, 0), ints_get(buf, 15, 0), ints_get(buf, 16, 0)) in
     m == 0 ? sg_res2(buf, 0, 57) : sg_res2(buf, 3, m)) :
  (mode == 1 ?
    (let t1 = sg_eval(6, 0, 10, 0, 10, 0, 10, 0, 8, 0, 10, 0, 9, 1, 1, 1) == 0 ? 1 : 0 in
     let t2 = sg_eval(5, 0, 10, 0, 10, 0, 10, 0, 8, 0, 10, 0, 9, 1, 1, 1) == 1 ? 1 : 0 in
     let t3 = sg_eval(6, 0, 10, 0, 10, 0, 10, 1, 7, 0, 10, 0, 9, 1, 1, 1) == 16 ? 1 : 0 in
     let t4 = sg_eval(6, 0, 10, 0, 10, 0, 10, 0, 8, 0, 10, 0, 9, 0, 1, 1) == 128 ? 1 : 0 in
     let t5 = sg_eval(6, 0, 10, 0, 10, 0, 10, 0, 8, 0, 10, 0, 9, 1, 0, 1) == 256 ? 1 : 0 in
     let t6 = sg_eval(6, 0, 10, 0, 10, 0, 10, 0, 8, 0, 10, 0, 9, 1, 1, 0) == 512 ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 in
     sg_res2(buf, p == 6 ? 0 : 1, p)) :
  sg_res2(buf, 2, -1));
