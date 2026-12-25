fn arithmetic_cost(p0: int, p1: int, p2: int, p3: int) -> int =
    (p0 + p2) + (p1 + p3) * 3;

fn prefer_implementation(p0: int, p1: int, p2: int, p3: int) -> int =
    (p0 < p2) ? 1
    : (p0 == p2) ? ((p1 < p3) ? 1 : 0)
    : 0;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? arithmetic_cost(a1, a2, a3, a4)
    : (mode == 1) ? prefer_implementation(a1, a2, a3, a4)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
