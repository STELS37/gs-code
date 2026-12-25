// Pure-GS lowered machine step dispatcher for MyVpnSession (mode=0) & BillingOrder (mode=1)
// Exhaustive (state, event) coverage; fail-closed -1 on illegal or terminal transitions
// args: [0]=state, [1]=event
// out:  [0]=next_state (0..4 or -1), [1]=is_terminal, [2]=accepted, [3]=state, [4]=event, [5]=mode

fn machine_step_lowered(args:ints, out:ints, mode:int) -> ints =
    let st = ints_get(args, 0, 0) in
    let ev = ints_get(args, 1, 0) in
    let vpn_next =
        (st == 0 && ev == 0) ? 1 :
        (st == 0 && ev == 3) ? 3 :
        (st == 1 && ev == 1) ? 2 :
        (st == 1 && ev == 2) ? 0 :
        (st == 1 && ev == 3) ? 3 :
        (st == 1 && ev == 4) ? 0 :
        (st == 2 && ev == 2) ? 1 :
        (st == 2 && ev == 3) ? 3 :
        (st == 2 && ev == 4) ? 1 : -1 in
    let bill_next =
        (st == 0 && ev == 0) ? 1 :
        (st == 0 && ev == 4) ? 4 :
        (st == 1 && ev == 1) ? 2 :
        (st == 1 && ev == 2) ? 0 :
        (st == 1 && ev == 4) ? 4 :
        (st == 2 && ev == 3) ? 3 : -1 in
    let nxt = mode == 0 ? vpn_next : (mode == 1 ? bill_next : -1) in
    let is_term =
        (mode == 0 && nxt == 3) ? 1 :
        (mode == 1 && (nxt == 3 || nxt == 4)) ? 1 : 0 in
    let ok = nxt >= 0 ? 1 : 0 in
    let r0 = ints_set(out, 0, nxt) in
    let r1 = ints_set(r0, 1, is_term) in
    let r2 = ints_set(r1, 2, ok) in
    let r3 = ints_set(r2, 3, st) in
    let r4 = ints_set(r3, 4, ev) in
    let r5 = ints_set(r4, 5, mode) in
    let r6 = ints_set(r5, 6, 0) in
    ints_set(r6, 7, 0);
