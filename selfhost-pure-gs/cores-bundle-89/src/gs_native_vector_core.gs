fn vector_coord(value: int, limit: int) -> int =
    (limit < 0) ? -1
    : (value < 0) ? 0
    : (value > limit) ? limit
    : value;

fn vector_lower(a: int, b: int) -> int =
    (a <= b) ? a : b;

fn vector_upper(a: int, b: int) -> int =
    (a >= b) ? a : b;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? vector_coord(a1, a2)
    : (mode == 1) ? vector_lower(a1, a2)
    : (mode == 2) ? vector_upper(a1, a2)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
