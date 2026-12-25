fn native_linear_cases_gate(args:ints, out:ints, mode:int) -> ints =
    let b = ints_get(args, 0, 0) in
    let d = ints_get(args, 1, 1) in
    let bad_dom = d <= 0 ? 1 : 0 in
    let safe_d = d <= 0 ? 1 : d in
    let q_raw = b / safe_d in
    let r_raw = b % safe_d in
    let q = r_raw < 0 ? (q_raw - 1) : q_raw in
    let ok = bad_dom == 0 ? 1 : 0 in
    let r0 = ints_set(out, 0, ok) in
    ints_set(r0, 1, ok == 1 ? q : 0);
