fn native_collection_lemma_gate(args:ints, out:ints, mode:int) -> ints =
    let i = ints_get(args, 0, 0) in
    let j = ints_get(args, 1, 0) in
    let p_neg = ints_set(args, -1, 888) in
    let neg_ok = ints_get(p_neg, j, -11) == ints_get(args, j, -11) ? 1 : 0 in
    let p_wr = ints_set(args, i, 333) in
    let exp_wr = (i >= 0 && i < 8 && i == j) ? 333 : ints_get(args, j, -5) in
    let wr_ok = ints_get(p_wr, j, -5) == exp_wr ? 1 : 0 in
    let ow_l = ints_set(args, i, 222) in
    let ow_t = ints_set(args, i, 111) in
    let ow_r = ints_set(ow_t, i, 222) in
    let ow_ok = ints_get(ow_l, j, -7) == ints_get(ow_r, j, -7) ? 1 : 0 in
    let u1 = ints_set(args, i, 555) in
    let u2 = ints_set(u1, i, ints_get(args, i, 0)) in
    let undo_ok = ints_get(u2, j, 0) == ints_get(args, j, 0) ? 1 : 0 in
    let r0 = ints_set(out, 0, neg_ok) in
    let r1 = ints_set(r0, 1, wr_ok) in
    let r2 = ints_set(r1, 2, ow_ok) in
    ints_set(r2, 3, undo_ok);
