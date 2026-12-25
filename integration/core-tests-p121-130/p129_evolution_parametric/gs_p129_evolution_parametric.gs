// Pure-GS contract for p129_evolution_parametric (replaces gs_p129_evolution_parametric.c)
// rop: 1=mul, iop: 2=add
fn p129_verify_transition(rop:int, iop:int, p1:int, p2:int) -> int =
  (rop == 1 && iop == 2 && p1 == p2) ? 1 : 0;

fn gs_p129_evolution_parametric() -> int =
  let c0 = p129_verify_transition(1, 2, 7, 7) == 1 ? 1 : 0 in
  let c1 = c0 + (p129_verify_transition(1, 2, 7, 8) == 0 ? 1 : 0) in
  let c2 = c1 + (p129_verify_transition(2, 2, 7, 7) == 0 && p129_verify_transition(1, 1, 7, 7) == 0 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
