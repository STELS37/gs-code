// Final 3 test/*.test.mjs Pure-GS Zero-Libc Contract/Parity Gate
// Mirrors core contract assertions of the 3 remaining test/*.test.mjs files:
//   suite 1: test/native-relations-constraints.test.mjs
//     - net-state composite FK, acyclic/self-ref guard, choice scope/rank/mutation,
//       concurrent claim conflict, staged mutation isolation
//   suite 2: test/native-relations.test.mjs
//     - demand activation mask parity, delta vs full recomputation parity,
//       hidden zero-sum membership, read-set filtering
//   suite 3: test/native-zero-dependency-audit.test.mjs
//     - zero static external npm deps, strict dynamic/data-URI rules,
//       reproducible Gen1==Gen2 fixed-point hash, zero-libc ELF64 invariants
//
// Zero-libc Region ABI (framed 8B LE count=16 + 16 x i32 LE words):
//   gs_driver_p3.elf --det-compile final_3_tests_gate.gs final_3_tests_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result
//
// Output frame words:
//   [0] verdict        (0 = PASS, else counterexample code)
//   [1] suite_id       (1..3)
//   [2] checks_passed
//   [3] checks_total   (8 for suite 1, 6 for suite 2, 6 for suite 3)
//   [4] computed_value (suite 1: max rank, suite 2: net count, suite 3: elf violation sum)
//   [5] gate_magic     (30303)

fn f3_suite1_verdict(
  parent_cnt:int, fk_ok:int, has_cycle:int, scope_ok:int,
  rank_a:int, rank_b:int, absent_mut:int, claim_conflict:int,
  staged_committed:int, stage_mode:int
) -> int
  ensures result == 0 || (result >= 6101 && result <= 6108)
  = parent_cnt < 0 ? 6101 :
    (fk_ok != 1 ? 6102 :
    (has_cycle != 0 ? 6103 :
    (scope_ok != 1 ? 6104 :
    (rank_a < 0 || rank_b < 0 ? 6105 :
    (absent_mut != 0 ? 6106 :
    (claim_conflict != 0 ? 6107 :
    (staged_committed != stage_mode ? 6108 : 0)))))));

fn f3_suite1_passed(
  parent_cnt:int, fk_ok:int, has_cycle:int, scope_ok:int,
  rank_a:int, rank_b:int, absent_mut:int, claim_conflict:int,
  staged_committed:int, stage_mode:int
) -> int =
  (parent_cnt >= 0 ? 1 : 0) +
  (fk_ok == 1 ? 1 : 0) +
  (has_cycle == 0 ? 1 : 0) +
  (scope_ok == 1 ? 1 : 0) +
  (rank_a >= 0 && rank_b >= 0 ? 1 : 0) +
  (absent_mut == 0 ? 1 : 0) +
  (claim_conflict == 0 ? 1 : 0) +
  (staged_committed == stage_mode ? 1 : 0);

fn f3_suite2_verdict(
  demanded:int, activated:int, ins_cnt:int, del_cnt:int,
  base_cnt:int, full_recomp:int, zero_exposed:int,
  rs_invalidated:int, matched_dirty:int
) -> int
  ensures result == 0 || (result >= 6201 && result <= 6206)
  = let net = base_cnt + ins_cnt - del_cnt in
    activated != demanded ? 6201 :
    (base_cnt < 0 || ins_cnt < 0 || del_cnt < 0 ? 6202 :
    (net != full_recomp ? 6203 :
    (net == 0 && zero_exposed != 0 ? 6204 :
    (rs_invalidated != 0 && matched_dirty == 0 ? 6205 :
    (matched_dirty != 0 && rs_invalidated == 0 ? 6206 : 0)))));

fn f3_suite2_passed(
  demanded:int, activated:int, ins_cnt:int, del_cnt:int,
  base_cnt:int, full_recomp:int, zero_exposed:int,
  rs_invalidated:int, matched_dirty:int
) -> int =
  let net = base_cnt + ins_cnt - del_cnt in
  (activated == demanded ? 1 : 0) +
  (base_cnt >= 0 && ins_cnt >= 0 && del_cnt >= 0 ? 1 : 0) +
  (net == full_recomp ? 1 : 0) +
  (net != 0 || zero_exposed == 0 ? 1 : 0) +
  (rs_invalidated == 0 || matched_dirty != 0 ? 1 : 0) +
  (matched_dirty == 0 || rs_invalidated != 0 ? 1 : 0);

fn f3_suite3_verdict(
  npm_deps:int, dyn_ext:int, data_uri:int,
  gen1_h:int, gen2_h:int, interp_c:int, dyn_c:int, needed_c:int,
  strict:int
) -> int
  ensures result == 0 || (result >= 6301 && result <= 6306)
  = npm_deps != 0 ? 6301 :
    (strict == 1 && dyn_ext != 0 ? 6302 :
    (strict == 1 && data_uri != 0 ? 6303 :
    (gen1_h == 0 || gen2_h == 0 ? 6304 :
    (gen1_h != gen2_h ? 6305 :
    (interp_c != 0 || dyn_c != 0 || needed_c != 0 ? 6306 : 0)))));

fn f3_suite3_passed(
  npm_deps:int, dyn_ext:int, data_uri:int,
  gen1_h:int, gen2_h:int, interp_c:int, dyn_c:int, needed_c:int,
  strict:int
) -> int =
  (npm_deps == 0 ? 1 : 0) +
  (strict != 1 || dyn_ext == 0 ? 1 : 0) +
  (strict != 1 || data_uri == 0 ? 1 : 0) +
  (gen1_h != 0 && gen2_h != 0 ? 1 : 0) +
  (gen1_h == gen2_h ? 1 : 0) +
  (interp_c == 0 && dyn_c == 0 && needed_c == 0 ? 1 : 0);

fn f3_gate_main(buf: ints) -> ints =
  let suite = ints_get(buf, 0, 0) in
  let w1 = ints_get(buf, 1, 0) in
  let w2 = ints_get(buf, 2, 0) in
  let w3 = ints_get(buf, 3, 0) in
  let w4 = ints_get(buf, 4, 0) in
  let w5 = ints_get(buf, 5, 0) in
  let w6 = ints_get(buf, 6, 0) in
  let w7 = ints_get(buf, 7, 0) in
  let w8 = ints_get(buf, 8, 0) in
  let w9 = ints_get(buf, 9, 0) in
  let w10 = ints_get(buf, 10, 0) in
  let verdict =
    suite == 1 ? f3_suite1_verdict(w1, w2, w3, w4, w5, w6, w7, w8, w9, w10) :
    (suite == 2 ? f3_suite2_verdict(w1, w2, w3, w4, w5, w6, w7, w9, w10) :
    (suite == 3 ? f3_suite3_verdict(w1, w2, w3, w4, w5, w6, w7, w8, w9) : 6001)) in
  let passed =
    suite == 1 ? f3_suite1_passed(w1, w2, w3, w4, w5, w6, w7, w8, w9, w10) :
    (suite == 2 ? f3_suite2_passed(w1, w2, w3, w4, w5, w6, w7, w9, w10) :
    (suite == 3 ? f3_suite3_passed(w1, w2, w3, w4, w5, w6, w7, w8, w9) : 0)) in
  let total = suite == 1 ? 8 : (suite == 2 || suite == 3 ? 6 : 0) in
  let computed =
    suite == 1 ? (w5 >= w6 ? w5 : w6) :
    (suite == 2 ? (w5 + w3 - w4) :
    (suite == 3 ? (w6 + w7 + w8) : 0)) in
  let b0 = ints_set(buf, 0, verdict) in
  let b1 = ints_set(b0, 1, suite) in
  let b2 = ints_set(b1, 2, passed) in
  let b3 = ints_set(b2, 3, total) in
  let b4 = ints_set(b3, 4, computed) in
  ints_set(b4, 5, 30303);
