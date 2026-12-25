fn op_meta(op: int, field: int) -> int =
    (op == 0) ? ((field == 0) ? 43 : (field == 1) ? 1 : (field == 2) ? 0 : -1)
    : (op == 1) ? ((field == 0) ? 45 : (field == 1) ? 1 : (field == 2) ? 0 : -1)
    : (op == 2) ? ((field == 0) ? 42 : (field == 1) ? 1 : (field == 2) ? 0 : -1)
    : (op == 3) ? ((field == 0) ? 61 : (field == 1) ? 3 : (field == 2) ? 0 : -1)
    : (op == 4) ? ((field == 0) ? 33 : (field == 1) ? 3 : (field == 2) ? 0 : -1)
    : (op == 5) ? ((field == 0) ? 60 : (field == 1) ? 1 : (field == 2) ? 0 : -1)
    : (op == 6) ? ((field == 0) ? 60 : (field == 1) ? 2 : (field == 2) ? 0 : -1)
    : (op == 7) ? ((field == 0) ? 62 : (field == 1) ? 1 : (field == 2) ? 0 : -1)
    : (op == 8) ? ((field == 0) ? 62 : (field == 1) ? 2 : (field == 2) ? 0 : -1)
    : (op == 9) ? ((field == 0) ? 38 : (field == 1) ? 2 : (field == 2) ? 0 : -1)
    : (op == 10) ? ((field == 0) ? 124 : (field == 1) ? 2 : (field == 2) ? 0 : -1)
    : (op == 11) ? ((field == 0) ? 43 : (field == 1) ? 3 : (field == 2) ? 1 : -1)
    : (op == 12) ? ((field == 0) ? 45 : (field == 1) ? 3 : (field == 2) ? 1 : -1)
    : (op == 13) ? ((field == 0) ? 42 : (field == 1) ? 3 : (field == 2) ? 1 : -1)
    : (op == 14) ? ((field == 0) ? 61 : (field == 1) ? 4 : (field == 2) ? 1 : -1)
    : (op == 15) ? ((field == 0) ? 33 : (field == 1) ? 4 : (field == 2) ? 1 : -1)
    : (op == 16) ? ((field == 0) ? 60 : (field == 1) ? 3 : (field == 2) ? 1 : -1)
    : (op == 17) ? ((field == 0) ? 60 : (field == 1) ? 4 : (field == 2) ? 1 : -1)
    : (op == 18) ? ((field == 0) ? 62 : (field == 1) ? 3 : (field == 2) ? 1 : -1)
    : (op == 19) ? ((field == 0) ? 62 : (field == 1) ? 4 : (field == 2) ? 1 : -1)
    : (op == 20) ? ((field == 0) ? 97 : (field == 1) ? 5 : (field == 2) ? 1 : -1)
    : (op == 21) ? ((field == 0) ? 111 : (field == 1) ? 4 : (field == 2) ? 1 : -1)
    : -1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? op_meta(a1, a2)
    : (mode == 1) ? 35
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
