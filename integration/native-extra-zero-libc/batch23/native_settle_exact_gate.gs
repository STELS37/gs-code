fn native_settle_exact_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let fee = ints_get(args, 1, 0) in
    let enforced = ints_get(args, 2, 0) in
    let pre_ok = (fee >= 0 && x >= fee) ? 1 : 0 in
    let net = (enforced == 0 || fee == 0) ? x : (x - fee) in
    let r0 = ints_set(out, 0, net) in
    let r1 = ints_set(r0, 1, 61) in
    ints_set(r1, 2, pre_ok);
