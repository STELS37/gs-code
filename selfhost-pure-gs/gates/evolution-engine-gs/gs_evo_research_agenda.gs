// Pure-GS Zero-Libc Evolution Research Agenda Kernel (replaces gs_evo_research_agenda.c)
// Covers 5 modules: friction, agenda, analysis, trial, evaluator.
// Scalar ABI (6 int64 inputs, 1 int64 result):
//   0 = PASS / not regressed
//   1 = REGRESSED (cand_metric > base_metric, matches --metric-delta rc=1)
//   2 = INVALID tag (friction_code not in 1..13, stage not in 1..6, area not in 1..9)
//   19..21 = clamp_budget selftest invariant failure

fn gs_clamp_budget(val:int, lo:int, hi:int) -> int
  = val < lo ? lo : (val > hi ? hi : val);

fn gs_evo_research_agenda_eval(
  friction_code_tag:int,
  friction_stage_tag:int,
  area_tag:int,
  budget_val:int,
  base_metric:int,
  cand_metric:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || (result >= 19 && result <= 21)
  = gs_clamp_budget(0, 1, 1000) != 1 ? 19 :
    (gs_clamp_budget(50, 1, 1000) != 50 ? 20 :
    (gs_clamp_budget(5000, 1, 1000) != 1000 ? 21 :
    (friction_code_tag < 1 || friction_code_tag > 13 ? 2 :
    (friction_stage_tag < 1 || friction_stage_tag > 6 ? 2 :
    (area_tag < 1 || area_tag > 9 ? 2 :
    (budget_val < 0 ? 2 :
    (cand_metric > base_metric ? 1 : 0)))))));
