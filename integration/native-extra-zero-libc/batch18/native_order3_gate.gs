fn native_order3_gate(args:ints, out:ints, mode:int) -> ints =
    let a = ints_get(args, 0, 0) in
    let b = ints_get(args, 1, 0) in
    let c = ints_get(args, 2, 0) in
    let enabled = ints_get(args, 3, 0) in
    let a1 = a > b ? b : a in
    let b1 = a > b ? a : b in
    let b2 = b1 > c ? c : b1 in
    let c2 = b1 > c ? b1 : c in
    let a3 = a1 > b2 ? b2 : a1 in
    let b3 = a1 > b2 ? a1 : b2 in
    let ox = enabled == 0 ? a : a3 in
    let oy = enabled == 0 ? b : b3 in
    let oz = enabled == 0 ? c : c2 in
    let r0 = ints_set(out, 0, ox) in
    let r1 = ints_set(r0, 1, oy) in
    let r2 = ints_set(r1, 2, oz) in
    ints_set(r2, 3, 97);
