fn native_formula_cases_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let b0 = (x <= 0 && (0 - x + 1) <= 0) ? 1 : 0 in
    let b1 = ((2 * x + 1) <= 0 && (0 - x) <= 0) ? 1 : 0 in
    let b2 = ((3 * x + 4) <= 0 && (0 - x - 1) <= 0) ? 1 : 0 in
    let b3 = ((x - 7) <= 0 && (0 - x + 8) <= 0) ? 1 : 0 in
    let ord_sat = (b0 == 1 || b1 == 1 || b2 == 1 || b3 == 1) ? 1 : 0 in
    let m3 = ((x - 7) <= 0 && (0 - x + 7) <= 0) ? 1 : 0 in
    let mut_sat = (b0 == 1 || b1 == 1 || b2 == 1 || m3 == 1) ? 1 : 0 in
    let r0 = ints_set(out, 0, ord_sat == 0 ? 1 : 0) in
    ints_set(r0, 1, mut_sat);
