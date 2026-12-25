fn op4(c0: int, c1: int, p0: int, p1: int, i: int) -> int =
    (i == 0) ? c0 : (i == 1) ? c1 : (i == 2) ? p0 : (i == 3) ? p1 : -1;

fn op5(c0: int, c1: int, p0: int, p1: int, f: int, i: int) -> int =
    (i == 0) ? c0 : (i == 1) ? c1 : (i == 2) ? p0 : (i == 3) ? p1 : (i == 4) ? f : -1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? op4(124, 124, 1, 2, a1)
    : (mode == 1) ? op4(38, 38, 2, 3, a1)
    : (mode == 2) ? op4(61, 61, 3, 4, a1)
    : (mode == 3) ? op4(33, 61, 3, 4, a1)
    : (mode == 4) ? op5(60, -1, 4, 5, 1, a1)
    : (mode == 5) ? op5(60, 61, 4, 5, 1, a1)
    : (mode == 6) ? op5(62, -1, 4, 5, 1, a1)
    : (mode == 7) ? op5(62, 61, 4, 5, 1, a1)
    : (mode == 8) ? op4(43, -1, 5, 6, a1)
    : (mode == 9) ? op4(45, -1, 5, 6, a1)
    : (mode == 10) ? op4(42, -1, 6, 7, a1)
    : (mode == 11) ? op4(33, -1, 7, 7, a1)
    : (mode == 12) ? op4(45, -1, 7, 7, a1)
    : (mode == 13) ? op4(63, 58, 0, 0, a1)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
