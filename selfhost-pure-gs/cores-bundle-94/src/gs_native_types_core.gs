fn valid_ty(t: int) -> int =
    (t == 1) ? 1 : (t == 2) ? 1 : (t == 3) ? 1 : (t == 4) ? 1 : 0;

fn type_conditional(p0: int, p1: int, p2: int) -> int =
    (p0 == 2) ? ((p1 == p2) ? ((valid_ty(p1) == 1) ? p1 : 0) : 0) : 0;

fn type_not(p0: int) -> int = (p0 == 2) ? 2 : 0;
fn type_neg(p0: int) -> int = (p0 == 1) ? 1 : 0;
fn type_logical(p0: int, p1: int) -> int = (p0 == 2) ? ((p1 == 2) ? 2 : 0) : 0;
fn type_equality(p0: int, p1: int) -> int = (p0 == p1) ? ((valid_ty(p0) == 1) ? 2 : 0) : 0;
fn type_arithmetic(p0: int, p1: int) -> int = (p0 == 1) ? ((p1 == 1) ? 1 : 0) : 0;
fn type_order(p0: int, p1: int) -> int = (p0 == 1) ? ((p1 == 1) ? 2 : 0) : 0;
fn type_text_len(p0: int) -> int = (p0 == 3) ? 1 : 0;
fn type_text_at(p0: int, p1: int) -> int = (p0 == 3) ? ((p1 == 1) ? 1 : 0) : 0;
fn type_text_slice(p0: int, p1: int, p2: int) -> int = (p0 == 3) ? ((p1 == 1) ? ((p2 == 1) ? 3 : 0) : 0) : 0;
fn type_text_concat(p0: int, p1: int) -> int = (p0 == 3) ? ((p1 == 3) ? 3 : 0) : 0;
fn type_ints_len(p0: int) -> int = (p0 == 4) ? 1 : 0;
fn type_ints_get(p0: int, p1: int, p2: int) -> int = (p0 == 4) ? ((p1 == 1) ? ((p2 == 1) ? 1 : 0) : 0) : 0;
fn type_ints_concat(p0: int, p1: int) -> int = (p0 == 4) ? ((p1 == 4) ? 4 : 0) : 0;
fn type_ints_set(p0: int, p1: int, p2: int) -> int = (p0 == 4) ? ((p1 == 1) ? ((p2 == 1) ? 4 : 0) : 0) : 0;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? type_conditional(a1, a2, a3)
    : (mode == 1) ? type_not(a1)
    : (mode == 2) ? type_neg(a1)
    : (mode == 3) ? type_logical(a1, a2)
    : (mode == 4) ? type_equality(a1, a2)
    : (mode == 5) ? type_arithmetic(a1, a2)
    : (mode == 6) ? type_order(a1, a2)
    : (mode == 7) ? type_text_len(a1)
    : (mode == 8) ? type_text_at(a1, a2)
    : (mode == 9) ? type_text_slice(a1, a2, a3)
    : (mode == 10) ? type_text_concat(a1, a2)
    : (mode == 11) ? type_ints_len(a1)
    : (mode == 12) ? type_ints_get(a1, a2, a3)
    : (mode == 13) ? type_ints_concat(a1, a2)
    : (mode == 14) ? type_ints_set(a1, a2, a3)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
