fn native_constructive_affine_gate(args:ints, out:ints, mode:int) -> ints =
    let a0 = ints_get(args, 0, 0) in
    let a1 = ints_get(args, 1, 0) in
    let a2 = ints_get(args, 2, 0) in
    let a3 = ints_get(args, 3, 0) in
    let a4 = ints_get(args, 4, 0) in
    let sd_ok = ((a0 + a1) % 2) == 0 ? 1 : 0 in
    let sd_x = (a0 + a1) / 2 in
    let sd_y = a0 - sd_x in
    let bs_feas = (a1 <= a2 && a3 <= a4 && a0 >= (a1 + a3) && a0 <= (a2 + a4)) ? 1 : 0 in
    let bs_cand = a0 - a4 in
    let bs_x = a1 > bs_cand ? a1 : bs_cand in
    let bs_y = a0 - bs_x in
    let sh_ok = a0 >= 0 ? 1 : 0 in
    let sh_q = a0 / 3 in
    let sh_r = a0 - sh_q * 3 in
    let sh_x = sh_q + (sh_r >= 1 ? 1 : 0) in
    let sh_y = sh_q + (sh_r >= 2 ? 1 : 0) in
    let pr_ok = (a0 >= a1 && a1 >= 0) ? 1 : 0 in
    let ok = mode == 0 ? sd_ok : (mode == 1 ? bs_feas : (mode == 2 ? sh_ok : pr_ok)) in
    let v1 = mode == 0 ? sd_x : (mode == 1 ? bs_x : (mode == 2 ? sh_x : (a0 - a1))) in
    let v2 = mode == 0 ? sd_y : (mode == 1 ? bs_y : (mode == 2 ? sh_y : a1)) in
    let v3 = mode == 2 ? sh_q : 0 in
    let r0 = ints_set(out, 0, ok) in
    let r1 = ints_set(r0, 1, ok == 1 ? v1 : 0) in
    let r2 = ints_set(r1, 2, ok == 1 ? v2 : 0) in
    ints_set(r2, 3, ok == 1 ? v3 : 0);
