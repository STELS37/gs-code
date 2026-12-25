fn native_paired_median_gate(args:ints, out:ints, mode:int) -> ints =
    let a = ints_get(args, 0, 0) in
    let b = ints_get(args, 1, 0) in
    let c = ints_get(args, 2, 0) in
    let d = ints_get(args, 3, 0) in
    let s1 = a > b ? b : a in
    let s2 = a > b ? a : b in
    let s3 = c > d ? d : c in
    let s4 = c > d ? c : d in
    let lo_mid = s1 > s3 ? s1 : s3 in
    let hi_mid = s2 < s4 ? s2 : s4 in
    let med4 = (lo_mid + hi_mid) / 2 in
    let r0 = ints_set(out, 0, 1) in
    ints_set(r0, 1, med4);
