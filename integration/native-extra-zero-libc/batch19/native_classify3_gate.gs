fn native_classify3_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let lo = ints_get(args, 1, 0) in
    let hi = ints_get(args, 2, 0) in
    let enforced = ints_get(args, 3, 0) in
    let pre_ok = lo <= hi ? 1 : 0 in
    let tag = enforced == 0 ? 0 : (x < lo ? 0 : (x <= hi ? 1 : 2)) in
    let val = enforced == 0 ? 0 : (x < lo ? (lo - x) : (x <= hi ? (x - lo) : (x - hi))) in
    let r0 = ints_set(out, 0, tag) in
    let r1 = ints_set(r0, 1, val) in
    ints_set(r1, 2, pre_ok);
