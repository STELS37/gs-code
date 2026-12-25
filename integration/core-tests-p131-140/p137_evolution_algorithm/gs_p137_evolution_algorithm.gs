// Pure-GS contract for p137_evolution_algorithm (replaces gs_p137_evolution_algorithm.c)
fn p137_pos_id(arity:int, ops_sig:int) -> int =
  (arity <= 0 || ops_sig <= 0) ? -1 : arity * 1000003 + ops_sig * 1009;

fn p137_check_apply(closed:int, univ:int, contract_ok:int) -> int =
  (closed < 0 || closed > 1 || univ < 0 || univ > 1 || contract_ok < 0 || contract_ok > 1) ? 3 :
  closed == 0 ? 3 : univ == 0 ? 3 : contract_ok == 0 ? 3 : 0;

fn gs_p137_evolution_algorithm() -> int =
  let c0 = p137_pos_id(2, 17) == p137_pos_id(2, 17) && p137_pos_id(2, 17) != p137_pos_id(3, 17) ? 1 : 0 in
  let c1 = c0 + (p137_pos_id(0, 17) == -1 ? 1 : 0) in
  let c2 = c1 + (p137_check_apply(1, 1, 1) == 0 ? 1 : 0) in
  let c3 = c2 + (p137_check_apply(0, 1, 1) == 3 && p137_check_apply(1, 0, 1) == 3 && p137_check_apply(1, 1, 0) == 3 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
