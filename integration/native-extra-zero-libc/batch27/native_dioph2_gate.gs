fn native_dioph2_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let y = ints_get(args, 1, 0) in
    let z = ints_get(args, 2, 0) in
    let s = ints_get(args, 3, 0) in
    let t = ints_get(args, 4, 0) in
    let enforced = ints_get(args, 5, 0) in
    let eq1 = (2 * x + 3 * y + 5 * z) == s ? 1 : 0 in
    let eq2 = (4 * x + 6 * y + 11 * z) == t ? 1 : 0 in
    let orig_ok = (eq1 == 1 && eq2 == 1) ? 1 : 0 in
    let rz = t - 2 * s in
    let rhs = s - 5 * rz in
    let keep = (enforced == 0 || orig_ok == 1) ? 1 : 0 in
    let ox = keep == 1 ? x : (0 - rhs) in
    let oy = keep == 1 ? y : rhs in
    let oz = keep == 1 ? z : rz in
    let r0 = ints_set(out, 0, ox) in
    let r1 = ints_set(r0, 1, oy) in
    let r2 = ints_set(r1, 2, oz) in
    ints_set(r2, 3, 41);
