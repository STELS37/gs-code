fn native_fee_tier_gate(args:ints, out:ints, mode:int) -> ints =
    let fee = ints_get(args, 0, 0) in
    let tier = ints_get(args, 1, 0) in
    let amt = ints_get(args, 2, 0) in
    let active = ints_get(args, 3, 0) in
    let af = amt <= 0 ? 0 : (amt <= 100 ? 5 : 15) in
    let at = amt <= 0 ? 0 : (amt <= 100 ? 1 : 2) in
    let ofee = active == 0 ? fee : af in
    let otier = active == 0 ? tier : at in
    let r0 = ints_set(out, 0, ofee) in
    let r1 = ints_set(r0, 1, otier) in
    ints_set(r1, 2, 89);
