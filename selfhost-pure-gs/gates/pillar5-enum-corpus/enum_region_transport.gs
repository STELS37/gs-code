// Pillar 5 enum + exhaustive match lowered reference: RegionTransport
// Variants (zero-cost int lowering, +0 B):
//   0 = IDLE, 1 = OPEN, 2 = SYNCING, 3 = SEALED
//   Unknown discriminant (< 0 or > 3) -> fail-closed (-1)
// args: [0]=state, [1]=event (0=open, 1=sync, 2=seal, 3=reset)
// out:  [0]=valid(1|-1), [1]=next_state(-1 if invalid), [2]=mtu_class(-1 if invalid)

fn enum_region_transport(args:ints, out:ints, mode:int) -> ints =
    let st = ints_get(args, 0, 0) in
    let ev = ints_get(args, 1, 0) in
    let known = (st >= 0 && st <= 3) ? 1 : 0 in
    let ev_ok = (ev >= 0 && ev <= 3) ? 1 : 0 in
    let next_st =
        st == 0 ? (ev == 0 ? 1 : (ev == 3 ? 0 : -1)) :
        st == 1 ? (ev == 1 ? 2 : (ev == 2 ? 3 : (ev == 3 ? 0 : -1))) :
        st == 2 ? (ev == 2 ? 3 : (ev == 1 ? 2 : -1)) :
        st == 3 ? (ev == 3 ? 0 : -1) : -1 in
    let mtu =
        st == 0 ? 0 :
        st == 1 ? 1500 :
        st == 2 ? 9000 :
        st == 3 ? 4096 : -1 in
    let ok = (known == 1 && ev_ok == 1 && next_st >= 0) ? 1 : -1 in
    let r0 = ints_set(out, 0, mode == 0 ? (known == 1 ? 1 : -1) : ok) in
    let r1 = ints_set(r0, 1, known == 1 ? next_st : -1) in
    ints_set(r1, 2, known == 1 ? mtu : -1);
