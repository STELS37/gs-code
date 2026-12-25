// Pure-GS contract for p158_graph (replaces gs_p158_graph.c)
// returns: 1=full-project, 2=affected, 3=err
fn p158_impact(file_code:int, d:int, e:int) -> int =
  (d < 0 || d > 1 || e < 0 || e > 1) ? 3 :
  (file_code == 3 || d == 1 || e == 1) ? 1 :
  (file_code == 1 || file_code == 2) ? 2 : 3;

fn gs_p158_graph() -> int =
  let c0 = p158_impact(3, 0, 0) == 1 && p158_impact(1, 1, 0) == 1 && p158_impact(2, 0, 1) == 1 ? 1 : 0 in
  let c1 = c0 + (p158_impact(1, 0, 0) == 2 && p158_impact(2, 0, 0) == 2 ? 1 : 0) in
  let c2 = c1 + (p158_impact(9, 0, 0) == 3 && p158_impact(1, 2, 0) == 3 && p158_impact(1, 0, -1) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
