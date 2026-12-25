// ABI v2 FLAGS (bits 8..11) & fail-closed intrinsic contract validator
// Mirrors docs/ABI_V2_WIDE_RPC_SPEC.md Sections 2-4
// args: [0]=op, [1]=flags, [2]=effect_mask, [3]=size_or_len, [4]=aux
// out:  [0]=status (0=OK or -203/-205/-206/-207/-208/-209), [1]=req_flag, [2]=req_eff

fn abi_v2_flags_contract(args:ints, out:ints, mode:int) -> ints =
    let op = ints_get(args, 0, 0) in
    let flags = ints_get(args, 1, 0) in
    let eff = ints_get(args, 2, 0) in
    let sz = ints_get(args, 3, 0) in
    let aux = ints_get(args, 4, 0) in
    let req_flag =
        op == 0 ? 256 :
        op == 1 ? 512 :
        op == 2 ? 1024 :
        op == 3 ? 2048 :
        op == 4 ? 2048 : 0 in
    let req_eff = op == 2 ? 4 : 0 in
    let has_flag = req_flag == 0 ? 0 : (((flags / req_flag) % 2) == 1 ? 1 : 0) in
    let has_eff = req_eff == 0 ? 1 : (((eff / req_eff) % 2) == 1 ? 1 : 0) in
    let has_dir = ((aux / 65536) % 2) == 1 ? 1 : 0 in
    let has_nofol = ((aux / 131072) % 2) == 1 ? 1 : 0 in
    let st_op =
        op == 0 ? ((aux < 0 || aux > 32 || sz < 0 || sz > 2048) ? -207 : 0) :
        op == 1 ? ((sz < 0 || sz > 65520) ? -208 : 0) :
        op == 2 ? ((has_dir == 0 || has_nofol == 0 || sz < 0 || sz > 65536) ? -209 : 0) :
        op == 3 ? ((sz < 0 || sz > 16777216) ? -203 : 0) :
        op == 4 ? ((sz < 0 || aux < sz * 2) ? -203 : 0) : -206 in
    let status =
        mode < 0 ? -206 :
        req_flag == 0 ? -206 :
        has_flag == 0 ? -205 :
        has_eff == 0 ? -205 : st_op in
    let r0 = ints_set(out, 0, status) in
    let r1 = ints_set(r0, 1, req_flag) in
    ints_set(r1, 2, req_eff);
