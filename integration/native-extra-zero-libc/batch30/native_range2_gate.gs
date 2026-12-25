fn native_range2_gate(args:ints, out:ints, mode:int) -> ints =
    let a = ints_get(args, 0, 0) in
    let b = ints_get(args, 1, 0) in
    let t = ints_get(args, 2, 0) in
    let k = ints_get(args, 3, 0) in
    let enforced = ints_get(args, 4, 0) in
    let pre_ok = k >= 1 ? 1 : 0 in
    let d1 = (a >= t && a <= (t + k) && b >= (a + 1)) ? 1 : 0 in
    let d2 = (a >= (t + k) && b >= (a + 2)) ? 1 : 0 in
    let orig_ok = (d1 == 1 || d2 == 1) ? 1 : 0 in
    let keep = (enforced == 0 || orig_ok == 1) ? 1 : 0 in
    let oa = keep == 1 ? a : t in
    let ob = keep == 1 ? b : (t + 1) in
    let r0 = ints_set(out, 0, oa) in
    let r1 = ints_set(r0, 1, ob) in
    let r2 = ints_set(r1, 2, 29) in
    ints_set(r2, 3, pre_ok);
