fn gcd_s(st:ints) -> ints =
    let a = ints_get(st, 4, 0) in
    let b = ints_get(st, 5, 0) in
    let d = b == 0 ? 1 : b in
    let na = b == 0 ? a : b in
    let nb = b == 0 ? 0 : (a - (a / d) * d) in
    ints_set(ints_set(st, 4, na), 5, nb);

fn check_div(t:int, g:int) -> int =
    let d = g == 0 ? 1 : g in
    let q = t / d in
    let r = t - q * d in
    g == 0 ? (t == 0 ? 1 : 0) : (r == 0 ? 1 : 0);

fn native_diophantine_bezout_gate(args:ints, out:ints, mode:int) -> ints =
    let a = ints_get(args, 0, 0) in
    let b = ints_get(args, 1, 0) in
    let t = ints_get(args, 2, 0) in
    let aa = a < 0 ? (0 - a) : a in
    let bb = b < 0 ? (0 - b) : b in
    let a0 = aa < bb ? bb : aa in
    let b0 = aa < bb ? aa : bb in
    let s0 = ints_set(ints_set(out, 4, a0), 5, b0) in
    let s1 = gcd_s(s0) in
    let s2 = gcd_s(s1) in
    let s3 = gcd_s(s2) in
    let s4 = gcd_s(s3) in
    let g = ints_get(s4, 4, 0) in
    let b4 = ints_get(s4, 5, 0) in
    let gfin = b4 == 0 ? g : b4 in
    let d2_feas = check_div(t, gfin) in
    let sc_ok = a >= 1 ? 1 : 0 in
    let sc_v = b > 0 ? b : 0 in
    let ok = mode == 0 ? d2_feas : sc_ok in
    let v1 = mode == 0 ? gfin : (sc_ok == 1 ? sc_v : 0) in
    let r0 = ints_set(out, 0, ok) in
    ints_set(r0, 1, v1);
