fn native_formula_laws_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let y = ints_get(args, 1, 0) in
    let int_comp = (x <= 0 && (0 - x + 1) <= 0) ? 1 : 0 in
    let law_ic = int_comp == 0 ? 1 : 0 in
    let b0 = ((x - 0) <= 0 && (0 - x + 1) <= 0) ? 1 : 0 in
    let b1 = ((2 * x + 1) <= 0 && (0 - x) <= 0) ? 1 : 0 in
    let b2 = ((3 * x + 4) <= 0 && (0 - x - 1) <= 0) ? 1 : 0 in
    let b3 = ((x - 7) <= 0 && (0 - x + 8) <= 0) ? 1 : 0 in
    let ord_unsat = (b0 == 0 && b1 == 0 && b2 == 0 && b3 == 0) ? 1 : 0 in
    let dm_lhs = (x <= 0 && y <= 0) ? 1 : 0 in
    let dm_rhs = (x > 0 || y > 0) ? 0 : 1 in
    let law_dm = dm_lhs == dm_rhs ? 1 : 0 in
    let r0 = ints_set(out, 0, law_ic) in
    let r1 = ints_set(r0, 1, law_dm) in
    ints_set(r1, 2, ord_unsat);
