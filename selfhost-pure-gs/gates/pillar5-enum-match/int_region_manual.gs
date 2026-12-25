// Hand-written int ternary baseline paired with enum_region_match.gs
fn enum_region_match(args:ints, out:ints, mode:int) -> ints =
    let r = ints_get(args, 0, 0) in
    let t = ints_get(args, 1, 0) in
    let cost = (r == 0 ? ((t == 0 ? (10) : (t == 1 ? (20) : (t == 2 ? (15) : (5))))) : (r == 1 ? (30) : (40))) in
    let r0 = ints_set(out, 0, mode == 0 ? 1 : cost) in
    let r1 = ints_set(r0, 1, r == 0 ? 1 : 0) in
    ints_set(r1, 2, t == 2 ? 1 : 0);
