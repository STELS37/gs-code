fn native_settle_fee_gate(args:ints, out:ints, mode:int) -> ints =
    let net = ints_get(args, 0, 0) in
    let fee = ints_get(args, 1, 0) in
    let a = ints_get(args, 2, 0) in
    let b = ints_get(args, 3, 0) in
    let enforced = ints_get(args, 4, 0) in
    let pre_ok = (a >= 0 && b >= 0) ? 1 : 0 in
    let s = a + b in
    let ef = s < 100 ? 0 : (s < 500 ? 5 : 20) in
    let enet = s - ef in
    let onet = enforced == 0 ? net : enet in
    let ofee = enforced == 0 ? fee : ef in
    let r0 = ints_set(out, 0, onet) in
    let r1 = ints_set(r0, 1, ofee) in
    let r2 = ints_set(r1, 2, 73) in
    ints_set(r2, 3, pre_ok);
