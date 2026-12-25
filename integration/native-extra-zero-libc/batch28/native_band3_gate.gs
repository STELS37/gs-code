fn native_band3_gate(args:ints, out:ints, mode:int) -> ints =
    let x = ints_get(args, 0, 0) in
    let y = ints_get(args, 1, 0) in
    let z = ints_get(args, 2, 0) in
    let lo = ints_get(args, 3, 0) in
    let hi = ints_get(args, 4, 0) in
    let enforced = ints_get(args, 5, 0) in
    let pre_ok = lo <= hi ? 1 : 0 in
    let comb = 2 * x + 3 * y + 5 * z in
    let orig_ok = (x >= 0 && y >= 0 && comb >= lo && comb <= hi) ? 1 : 0 in
    let keep = (enforced == 0 || orig_ok == 1) ? 1 : 0 in
    let raw_rem = lo % 5 in
    let rem = raw_rem < 0 ? (raw_rem + 5) : raw_rem in
    let rx = rem == 2 ? 1 : (rem == 4 ? 2 : 0) in
    let ry = rem == 1 ? 2 : (rem == 3 ? 1 : 0) in
    let rz = (lo - (2 * rx + 3 * ry)) / 5 in
    let ox = keep == 1 ? x : rx in
    let oy = keep == 1 ? y : ry in
    let oz = keep == 1 ? z : rz in
    let r0 = ints_set(out, 0, ox) in
    let r1 = ints_set(r0, 1, oy) in
    let r2 = ints_set(r1, 2, oz) in
    let r3 = ints_set(r2, 3, 37) in
    ints_set(r3, 4, pre_ok);
