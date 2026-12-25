// Pure-GS contract for p151_native_formula_checker_greenchat (replaces gs_p151_native_formula_checker_greenchat.c)
// returns: 0=verified, 1=rejected, 3=err
fn p151_check_contract(contracts:int, src_mod:int, changed:int) -> int =
  (contracts != 4 || src_mod != 0) ? 3 :
  changed == 1 ? 1 : 0;

fn p151_branch_count(n:int) -> int = n <= 0 ? 3 : 0;

fn gs_p151_native_formula_checker_greenchat() -> int =
  let c0 = p151_check_contract(4, 0, 0) == 0 && p151_check_contract(4, 0, 1) == 1 ? 1 : 0 in
  let c1 = c0 + (p151_check_contract(3, 0, 0) == 3 && p151_check_contract(4, 1, 0) == 3 ? 1 : 0) in
  let c2 = c1 + (p151_branch_count(1) == 0 && p151_branch_count(0) == 3 && p151_branch_count(-2) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
