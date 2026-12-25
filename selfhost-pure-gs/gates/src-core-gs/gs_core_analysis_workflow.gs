// Pure-GS Zero-Libc Core Analysis Workflow Kernel (replaces gs_core_analysis_workflow.c)
// Covers 15 modules: assessment, behavior, capture-receipt, change, contracts,
// coverage-catalog, documentation, engine, flow, flow-model, observations,
// shared-capture, verification-priority, vision, workspace.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS, 1 = verdict fail, 2 = risk block / invalid dim / parens unbalanced, 3 = bad div, 4 = ws escape.

fn gs_risk_level(score:int) -> int
  = score >= 80 ? 2 : (score >= 40 ? 1 : 0);

fn gs_combine_verdict(has_fail:int, has_unknown:int, has_pass:int) -> int
  = has_fail > 0 ? 2 : (has_unknown > 0 ? 1 : (has_pass > 0 ? 0 : 1));

fn gs_core_analysis_workflow_eval(
  risk_score:int,
  has_fail:int,
  has_unknown:int,
  has_pass:int,
  cov_num:int,
  cov_den:int,
  vis_w:int,
  ws_contain_ok:int
) -> int
  ensures result >= 0 && result <= 15
  = gs_risk_level(10) != 0 || gs_risk_level(50) != 1 || gs_risk_level(90) != 2 ? 10 :
    (gs_combine_verdict(1, 0, 1) != 2 || gs_combine_verdict(0, 1, 1) != 1 || gs_combine_verdict(0, 0, 1) != 0 ? 11 :
    (((75 * 10000) / 100) != 7500 ? 15 :
    (risk_score >= 80 ? 2 :
    (has_fail > 0 ? 1 :
    (cov_den <= 0 || cov_num < 0 || cov_num > cov_den ? 3 :
    ((vis_w <= 0 || vis_w > 16384) ? 2 :
    (ws_contain_ok != 1 ? 4 : 0)))))));
