fn native_pack2_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let y = ints_get(args, 1, 0) in
    let a = ints_get(args, 2, 0) in
    let b = ints_get(args, 3, 0) in
    let enforced = ints_get(args, 4, 0) in
    let pre_ok = (a >= 0 && b >= 0) ? 1 : 0 in
    let orig_ok = (x >= 0 && y >= 0 && (x + 2 * y) >= a && (2 * x + y) >= b) ? 1 : 0 in
    let keep = (enforced == 0 || orig_ok == 1) ? 1 : 0 in
    let ox = keep == 1 ? x : b in
    let oy = keep == 1 ? y : a in
    let r0 = ints_set(out, 0, ox) in
    let r1 = ints_set(r0, 1, oy) in
    let r2 = ints_set(r1, 2, 29) in
    ints_set(r2, 3, pre_ok);
