fn pg_workspace(p0: int) -> int =
    (p0 * 20) + 23;

fn pg_frame(p0: int) -> int =
    8 + (10 * p0);

fn pg_address(p0: int, p1: int) -> int =
    (5 * p1) + ((10 * p0) + 18);

fn pg_punctuation(p0: int, p1: int) -> int =
    (p0 < 0) ? -1
    : (p0 >= 128) ? -1
    : (p1 < 0) ? (p0 * 5)
    : (p1 == 61) ? ((p0 * 5) + 1)
    : (p1 == 62) ? ((p0 * 5) + 2)
    : (p1 == 38) ? ((p0 * 5) + 3)
    : (p1 == 124) ? ((p0 * 5) + 4)
    : -1;

fn pg_token_capacity(p0: int) -> int =
    (7 * p0) + 15;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? pg_workspace(a1)
    : (mode == 1) ? pg_frame(a1)
    : (mode == 2) ? pg_address(a1, a2)
    : (mode == 3) ? pg_punctuation(a1, a2)
    : (mode == 4) ? pg_token_capacity(a1)
    : -1;
