// Pure-GS contract for p131_evolution_composition (replaces gs_p131_evolution_composition.c)
// rule codes: 1=ring_mul_add, 2=closed_clamp, 3=param_scale
fn p131_valid_rule(r:int) -> bool = r >= 1 && r <= 3;

// Order-independent canonical pair identity (converges for (a,b) and (b,a))
fn p131_compose(r1:int, r2:int, reviewed_out:int) -> int =
  (!p131_valid_rule(r1) || !p131_valid_rule(r2) || reviewed_out != 0) ? -1 :
  let a = r1 <= r2 ? r1 : r2 in
  let b = r1 <= r2 ? r2 : r1 in
  a * 16 + b;

fn gs_p131_evolution_composition() -> int =
  let a = p131_compose(1, 3, 0) in
  let b = p131_compose(3, 1, 0) in
  let c = p131_compose(2, 3, 0) in
  let c0 = (a >= 0 && a == b) ? 1 : 0 in
  let c1 = c0 + (c >= 0 && c != a ? 1 : 0) in
  let c2 = c1 + (p131_compose(1, 3, 1) == -1 ? 1 : 0) in
  let c3 = c2 + (p131_compose(9, 3, 0) == -1 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
