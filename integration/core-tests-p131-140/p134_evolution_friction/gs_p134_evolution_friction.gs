// Pure-GS contract for p134_evolution_friction (replaces gs_p134_evolution_friction.c)
// kind: 1=unknown_obligation, 2=ordinary_error, 3=unreachable_domain, 4=observer_write_fail
fn p134_classify_defect(kind:int) -> int =
  (kind >= 1 && kind <= 4) ? 0 : 3;

fn p134_coalesce(count:int) -> int =
  count <= 0 ? 3 : 0;

fn gs_p134_evolution_friction() -> int =
  let c0 = p134_classify_defect(1) == 0 && p134_classify_defect(2) == 0 ? 1 : 0 in
  let c1 = c0 + (p134_classify_defect(3) == 0 && p134_classify_defect(4) == 0 ? 1 : 0) in
  let c2 = c1 + (p134_classify_defect(9) == 3 ? 1 : 0) in
  let c3 = c2 + (p134_coalesce(0) == 3 && p134_coalesce(3) == 0 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
