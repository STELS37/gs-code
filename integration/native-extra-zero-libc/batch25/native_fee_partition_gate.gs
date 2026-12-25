fn native_fee_partition_gate(args:ints, out:ints, mode:int) -> ints =
    let amt = ints_get(args, 0, 0) in
    let net = ints_get(args, 1, 0) in
    let f = ints_get(args, 2, 0) in
    let enforced = ints_get(args, 3, 0) in
    let e_net = amt <= 0 ? 0 : (amt <= 100 ? (amt - 1) : (amt - 5)) in
    let e_f = amt <= 0 ? 0 : (amt <= 100 ? 1 : 5) in
    let ox = enforced == 0 ? net : e_net in
    let oy = enforced == 0 ? f : e_f in
    let r0 = ints_set(out, 0, ox) in
    let r1 = ints_set(r0, 1, oy) in
    ints_set(r1, 2, 47);
