// Pure-GS contract for p128_evolution_generalize_structural (replaces gs_p128_evolution_generalize_structural.c)
fn p128_family_fp(dom:int, op:int, lit:int, guard:int) -> int =
  (dom < 1 || dom > 3 || op < 1 || op > 3 || guard < 0 || guard > 2) ? -1 :
  (((dom * 10 + op) * 10 + guard) * 1000000) + (lit % 1000000);

fn gs_p128_evolution_generalize_structural() -> int =
  let f1 = p128_family_fp(1, 2, 42, 1) in
  let f2 = p128_family_fp(1, 2, 42, 1) in
  let f3 = p128_family_fp(1, 2, 43, 1) in
  let f4 = p128_family_fp(2, 2, 42, 1) in
  let c0 = f1 > 0 && f1 == f2 ? 1 : 0 in
  let c1 = c0 + (f1 != f3 && f1 != f4 ? 1 : 0) in
  let c2 = c1 + (p128_family_fp(0, 2, 42, 1) == -1 && p128_family_fp(1, 4, 42, 1) == -1 && p128_family_fp(1, 2, 42, 3) == -1 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
