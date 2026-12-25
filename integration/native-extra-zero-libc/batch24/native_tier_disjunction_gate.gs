fn native_tier_disjunction_gate(args:ints, out:ints, mode:int) -> ints =
    let net = ints_get(args, 0, 0) in
    let f = ints_get(args, 1, 0) in
    let tier = ints_get(args, 2, 0) in
    let amt = ints_get(args, 3, 0) in
    let enforced = ints_get(args, 4, 0) in
    let pre_ok = amt >= 10 ? 1 : 0 in
    let ef = (tier == 1 || tier == 2) ? 1 : (tier == 3 ? 5 : 10) in
    let onet = enforced == 0 ? net : (amt - ef) in
    let ofee = enforced == 0 ? f : ef in
    let r0 = ints_set(out, 0, onet) in
    let r1 = ints_set(r0, 1, ofee) in
    let r2 = ints_set(r1, 2, 53) in
    ints_set(r2, 3, pre_ok);
