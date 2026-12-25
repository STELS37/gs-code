// Pure-GS contract for p136_evolution_reuse (replaces gs_p136_evolution_reuse.c)
// Return: 0=admit, 1=neg_ev, 2=goal_mismatch, 3=contract_changed, 4=callee_invalidated, -1=err
fn p136_admit_patch(pos:int, gm:int, cs:int, cl:int) -> int =
  (pos < 0 || pos > 1 || gm < 0 || gm > 1 || cs < 0 || cs > 1 || cl < 0 || cl > 1) ? -1 :
  pos == 0 ? 1 : gm == 0 ? 2 : cs == 0 ? 3 : cl == 0 ? 4 : 0;

// scope: 1=local (unauthorized), 2=reproved (authorized), else 3
fn p136_foreign_caller(scope:int) -> int =
  scope == 1 ? 0 : scope == 2 ? 1 : 3;

fn gs_p136_evolution_reuse() -> int =
  let c0 = p136_admit_patch(1, 1, 1, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p136_admit_patch(0, 1, 1, 1) == 1 && p136_admit_patch(1, 0, 1, 1) == 2 ? 1 : 0) in
  let c2 = c1 + (p136_admit_patch(1, 1, 0, 1) == 3 && p136_admit_patch(1, 1, 1, 0) == 4 ? 1 : 0) in
  let c3 = c2 + (p136_foreign_caller(1) == 0 && p136_foreign_caller(2) == 1 && p136_foreign_caller(9) == 3 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
