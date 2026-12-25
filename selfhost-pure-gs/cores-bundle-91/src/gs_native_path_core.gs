fn path_crossing_sign(p0: int, p1: int, p2: int) -> int =
    (p0 <= p2)
    ? ((p2 < p1) ? 1 : ((p1 <= p2) ? ((p2 < p0) ? -1 : 0) : 0))
    : ((p1 <= p2) ? ((p2 < p0) ? -1 : 0) : 0);

fn path_reverse_sign(p0: int, p1: int, p2: int) -> int =
    path_crossing_sign(p0, p1, p2) + path_crossing_sign(p1, p0, p2);

fn path_even_crossing(inside: int, delta: int) -> int =
    (delta < -1) ? -1
    : (delta > 1) ? -1
    : (delta == 0) ? inside
    : (inside == 0) ? 1
    : 0;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? path_crossing_sign(a1, a2, a3)
    : (mode == 1) ? path_reverse_sign(a1, a2, a3)
    : (mode == 2) ? path_even_crossing(a1, a2)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
