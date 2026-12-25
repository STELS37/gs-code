fn native_band2_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let y = ints_get(args, 1, 0) in
    let lo = ints_get(args, 2, 0) in
    let hi = ints_get(args, 3, 0) in
    let enforced = ints_get(args, 4, 0) in
    let s = 2 * x + 3 * y in
    let orig_ok = (s >= lo && s <= hi) ? 1 : 0 in
    let keep = (enforced == 0 || orig_ok == 1) ? 1 : 0 in
    let ox = keep == 1 ? x : (0 - lo) in
    let oy = keep == 1 ? y : lo in
    let r0 = ints_set(out, 0, ox) in
    let r1 = ints_set(r0, 1, oy) in
    ints_set(r1, 2, 17);
