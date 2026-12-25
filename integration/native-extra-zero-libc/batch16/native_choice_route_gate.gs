fn native_choice_route_gate(args:ints, out:ints, mode:int) -> ints =
    let s = ints_get(args, 0, 0) in
    let lo = ints_get(args, 1, 0) in
    let enforced = ints_get(args, 2, 0) in
    let pre_ok = s >= (lo + lo + 1) ? 1 : 0 in
    let is_ok = (pre_ok == 1 && enforced != 0 && s >= 0) ? 1 : 0 in
    let v0 = is_ok == 1 ? lo : (enforced == 0 ? 0 : s) in
    let v1 = is_ok == 1 ? (s - lo) : 0 in
    let r0 = ints_set(out, 0, pre_ok) in
    let r1 = ints_set(r0, 1, is_ok) in
    let r2 = ints_set(r1, 2, v0) in
    ints_set(r2, 3, v1);
