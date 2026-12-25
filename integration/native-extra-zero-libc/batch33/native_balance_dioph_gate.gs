fn native_balance_dioph_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let y = ints_get(args, 1, 0) in
    let t = ints_get(args, 2, 0) in
    let enforced = ints_get(args, 3, 0) in
    let orig_ok = (2 * x + 3 * y) == t ? 1 : 0 in
    let keep = (enforced == 0 || orig_ok == 1) ? 1 : 0 in
    let ox = keep == 1 ? x : (0 - t) in
    let oy = keep == 1 ? y : t in
    let r0 = ints_set(out, 0, ox) in
    let r1 = ints_set(r0, 1, oy) in
    ints_set(r1, 2, 11);
