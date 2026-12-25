// Pure-GS contract for p132_evolution_quality (replaces gs_p132_evolution_quality.c)
// Return: 0=consistent, 1=reopen(conflict), 2=stale_proof, 3=independent_goal, -1=ERR_BOOL
fn p132_classify(c:int, s:int, ind:int) -> int =
  (c < 0 || c > 1 || s < 0 || s > 1 || ind < 0 || ind > 1) ? -1 :
  c == 1 ? 1 : s == 1 ? 2 : ind == 1 ? 3 : 0;

fn p132_metric_cmp(decl:int, calc:int) -> int =
  decl == calc ? 1 : 0;

fn gs_p132_evolution_quality() -> int =
  let c0 = p132_classify(1, 0, 0) == 1 && p132_classify(0, 1, 0) == 2 ? 1 : 0 in
  let c1 = c0 + (p132_classify(0, 0, 1) == 3 && p132_classify(0, 0, 0) == 0 ? 1 : 0) in
  let c2 = c1 + (p132_classify(2, 0, 0) == -1 ? 1 : 0) in
  let c3 = c2 + (p132_metric_cmp(42, 42) == 1 && p132_metric_cmp(42, 43) == 0 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
