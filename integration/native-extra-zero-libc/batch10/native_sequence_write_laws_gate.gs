fn native_sequence_write_laws_gate(args:ints, out:ints, mode:int) -> ints =
    let idx = ints_get(args, 0, 0) in
    let a = ints_get(args, 1, 0) in
    let b = ints_get(args, 2, 0) in
    let fb = ints_get(args, 3, -999) in
    let probe = ints_get(args, 4, 0) in
    let t1 = ints_set(args, idx, a) in
    let lhs = ints_set(t1, idx, b) in
    let rhs = ints_set(args, idx, b) in
    let ow_ok = ints_get(lhs, probe, fb) == ints_get(rhs, probe, fb) ? 1 : 0 in
    let orig = ints_get(args, idx, fb) in
    let u1 = ints_set(args, idx, a) in
    let restored = ints_set(u1, idx, orig) in
    let undo_ok = ints_get(restored, probe, fb) == ints_get(args, probe, fb) ? 1 : 0 in
    let oob_ok = (idx < 0 || idx >= 8) ? (ints_get(args, idx, fb) == fb ? 1 : 0) : 1 in
    let r0 = ints_set(out, 0, ow_ok) in
    let r1 = ints_set(r0, 1, undo_ok) in
    ints_set(r1, 2, oob_ok);
