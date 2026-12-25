fn gradient_project(p0: int, p1: int, p2: int, p3: int, p4: int, p5: int) -> int =
    (p4 * (p0 - p2)) + (p5 * (p1 - p3));

fn gradient_phase(n: int, d: int) -> int =
    (n <= 0) ? 0
    : (n >= d) ? (d * 255)
    : (n * 255);

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? gradient_project(a1, a2, a3, a4, a5, a6)
    : (mode == 1) ? gradient_phase(a1, a2)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
