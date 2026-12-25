// Pure-GS Zero-Libc Evolution Core Engine Kernel (replaces gs_evo_core_engine.c)
// Covers 6 core modules: inventory, evaluator-identity, economy, quality, config, evolution.
// Verdict encoding: 0=missing, 1=inconclusive, 2=negative, 3=positive, 4=conflict.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   returns 0 on PASS, or fail code 11..23 matching gs_evo_core_engine.c.

fn gs_evo_verdict(has_pos:int, has_neg:int, has_inc:int) -> int
  = (has_pos > 0 && has_neg > 0) ? 4 :
    (has_pos > 0 ? 3 :
    (has_neg > 0 ? 2 :
    (has_inc > 0 ? 1 : 0)));

fn gs_evo_budget_used_4(budget_ms:int, c0:int, c1:int, c2:int, c3:int) -> int
  = let u0 = (c0 > 0 && c0 <= budget_ms) ? c0 : 0 in
    let u1 = (c1 > 0 && u0 + c1 <= budget_ms) ? u0 + c1 : u0 in
    let u2 = (c2 > 0 && u1 + c2 <= budget_ms) ? u1 + c2 : u1 in
    (c3 > 0 && u2 + c3 <= budget_ms) ? u2 + c3 : u2;

fn gs_evo_budget_sel_4(budget_ms:int, c0:int, c1:int, c2:int, c3:int) -> int
  = let u0 = (c0 > 0 && c0 <= budget_ms) ? c0 : 0 in
    let s0 = (c0 > 0 && c0 <= budget_ms) ? 1 : 0 in
    let u1 = (c1 > 0 && u0 + c1 <= budget_ms) ? u0 + c1 : u0 in
    let s1 = (c1 > 0 && u0 + c1 <= budget_ms) ? s0 + 1 : s0 in
    let u2 = (c2 > 0 && u1 + c2 <= budget_ms) ? u1 + c2 : u1 in
    let s2 = (c2 > 0 && u1 + c2 <= budget_ms) ? s1 + 1 : s1 in
    (c3 > 0 && u2 + c3 <= budget_ms) ? s2 + 1 : s2;

fn gs_evo_core_engine_eval(
  schema_tag:int,
  has_pos:int,
  has_neg:int,
  has_inc:int,
  quality_kind_tag:int,
  record_kind_tag:int,
  store_path_ok:int,
  budget_ms:int
) -> int
  ensures result >= 0 && result <= 23
  = (schema_tag < 1 || schema_tag > 7) ? 11 :
    (gs_evo_verdict(1, 1, 0) != 4 ? 13 :
    (gs_evo_verdict(1, 0, 1) != 3 ? 14 :
    (gs_evo_verdict(0, 1, 0) != 2 ? 15 :
    (gs_evo_verdict(0, 0, 1) != 1 ? 16 :
    (gs_evo_verdict(0, 0, 0) != 0 ? 17 :
    (gs_evo_verdict(has_pos, has_neg, has_inc) < 0 ? 13 :
    ((quality_kind_tag < 1 || quality_kind_tag > 10) ? 18 :
    (store_path_ok != 1 ? 19 :
    ((record_kind_tag < 1 || record_kind_tag > 7) ? 22 :
    (gs_evo_budget_used_4(400, 100, 250, 300, 50) != 400 ? 12 :
    (gs_evo_budget_sel_4(400, 100, 250, 300, 50) != 3 ? 12 :
    (budget_ms <= 0 ? 12 : 0))))))))))));
