// ABI v2 wide RPC (lo, hi) limb pair arithmetic verifier (base 10^6 limbs)
// args: [0]=a_lo, [1]=a_hi, [2]=b_lo, [3]=b_hi
// mode: 0=add (with carry), 1=sub (with borrow)
// out:  [0]=sum_or_diff_lo, [1]=sum_or_diff_hi, [2]=carry_or_borrow(0|1)

fn abi_v2_u128_pair(args:ints, out:ints, mode:int) -> ints =
    let a_lo = ints_get(args, 0, 0) in
    let a_hi = ints_get(args, 1, 0) in
    let b_lo = ints_get(args, 2, 0) in
    let b_hi = ints_get(args, 3, 0) in
    let add_s = a_lo + b_lo in
    let add_c = add_s >= 1000000 ? 1 : 0 in
    let add_lo = add_c == 1 ? (add_s - 1000000) : add_s in
    let add_h = a_hi + b_hi + add_c in
    let add_ov = add_h >= 1000000 ? 1 : 0 in
    let add_hi = add_ov == 1 ? (add_h - 1000000) : add_h in
    let sub_b = a_lo < b_lo ? 1 : 0 in
    let sub_lo = sub_b == 1 ? (a_lo + 1000000 - b_lo) : (a_lo - b_lo) in
    let sub_h = a_hi - b_hi - sub_b in
    let sub_uf = sub_h < 0 ? 1 : 0 in
    let sub_hi = sub_uf == 1 ? (sub_h + 1000000) : sub_h in
    let r0 = ints_set(out, 0, mode == 0 ? add_lo : sub_lo) in
    let r1 = ints_set(r0, 1, mode == 0 ? add_hi : sub_hi) in
    ints_set(r1, 2, mode == 0 ? add_ov : sub_uf);
