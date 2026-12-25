// Pillar 5 enum + exhaustive match lowered reference: BillingState
// Variants (zero-cost int lowering, +0 B):
//   0 = DRAFT, 1 = INVOICED, 2 = AUTHORIZED, 3 = SETTLED, 4 = REFUNDED
//   Unknown discriminant (< 0 or > 4) -> fail-closed (-1)
// args: [0]=state, [1]=action (0=invoice, 1=authorize, 2=settle, 3=refund)
// out:  [0]=valid(1|-1), [1]=next_state(-1 if invalid), [2]=fee_bps(-1 if invalid)

fn enum_billing_state(args:ints, out:ints, mode:int) -> ints =
    let st = ints_get(args, 0, 0) in
    let act = ints_get(args, 1, 0) in
    let known = (st >= 0 && st <= 4) ? 1 : 0 in
    let next_st =
        st == 0 ? (act == 0 ? 1 : -1) :
        st == 1 ? (act == 1 ? 2 : -1) :
        st == 2 ? (act == 2 ? 3 : (act == 3 ? 4 : -1)) :
        st == 3 ? (act == 3 ? 4 : -1) :
        st == 4 ? -1 : -1 in
    let fee_bps =
        st == 0 ? 0 :
        st == 1 ? 50 :
        st == 2 ? 125 :
        st == 3 ? 250 :
        st == 4 ? 0 : -1 in
    let ok = (known == 1 && next_st >= 0) ? 1 : -1 in
    let r0 = ints_set(out, 0, mode == 0 ? (known == 1 ? 1 : -1) : ok) in
    let r1 = ints_set(r0, 1, known == 1 ? next_st : -1) in
    ints_set(r1, 2, known == 1 ? fee_bps : -1);
