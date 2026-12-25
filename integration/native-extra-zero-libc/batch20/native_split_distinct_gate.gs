fn native_split_distinct_gate(args:ints, out:ints, mode:int) -> ints =
    let s = ints_get(args, 0, 0) in
    let lo = ints_get(args, 1, 0) in
    let enforced = ints_get(args, 2, 0) in
    let pre_ok = s >= (lo + lo + 1) ? 1 : 0 in
    let a = pre_ok == 0 ? 0 : (enforced == 0 ? 0 : lo) in
    let b = pre_ok == 0 ? 0 : (enforced == 0 ? 0 : (s - lo)) in
    let va = ints_get(args, 3, 0) in
    let vb = ints_get(args, 4, 0) in
    let ver_dis = (va == 0 && vb == 0) ? 1 : 0 in
    let ver_en = (va >= lo && vb >= lo && (va + vb) == s && va != vb) ? 1 : 0 in
    let ver_ok = pre_ok == 0 ? 0 : (enforced == 0 ? ver_dis : ver_en) in
    let ok = mode == 0 ? pre_ok : ver_ok in
    let rc = ok == 1 ? 0 : 3 in
    let r0 = ints_set(out, 0, ok) in
    let r1 = ints_set(r0, 1, a) in
    let r2 = ints_set(r1, 2, b) in
    ints_set(r2, 3, rc);
