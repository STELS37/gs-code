fn curve_defect(p0: int, p1: int, p2: int) -> int =
    ((3 * p1) - (2 * p0)) - p2;

fn curve_mid(p0: int, p1: int, p2: int, p3: int) -> int =
    ((p0 + p1) + (2 * (p1 + p2))) + (p2 + p3);

fn curve_chord_difference(p0: int, p1: int, p2: int, p3: int, p4: int, p5: int) -> int =
    (p4 * p5) * ((p5 * curve_defect(p0, p1, p3)) + (p4 * curve_defect(p3, p2, p0)));

fn curve_quad_mid(p0: int, p1: int, p2: int) -> int =
    (p0 + p1) + (p1 + p2);

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? curve_defect(a1, a2, a3)
    : (mode == 1) ? curve_mid(a1, a2, a3, a4)
    : (mode == 2) ? curve_chord_difference(a1, a2, a3, a4, a5, a6)
    : (mode == 3) ? curve_quad_mid(a1, a2, a3)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
