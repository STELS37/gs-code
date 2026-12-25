fn tg_capacity(p0: int) -> int =
    8 + (4 * p0);

fn tg_address(p0: int) -> int =
    (2 * p0) + 6;

fn tg_frame(p0: int, p1: int) -> int =
    (2 * p1) + ((2 * p0) + 6);

fn tg_arity(p0: int) -> int =
    (p0 == 1) ? 0
    : (p0 == 2) ? 1 : (p0 == 7) ? 1 : (p0 == 8) ? 1 : (p0 == 10) ? 1 : (p0 == 14) ? 1
    : (p0 == 3) ? 2 : (p0 == 4) ? 2 : (p0 == 5) ? 2 : (p0 == 6) ? 2
    : (p0 == 11) ? 2 : (p0 == 13) ? 2 : (p0 == 16) ? 2 : (p0 == 18) ? 2
    : (p0 == 9) ? 3 : (p0 == 12) ? 3 : (p0 == 15) ? 3 : (p0 == 17) ? 3 : (p0 == 19) ? 3
    : -1;

fn tg_valid(p0: int) -> int =
    (p0 >= 1) ? ((p0 <= 4) ? 1 : 0) : 0;

fn tg_same(p0: int, p1: int) -> int =
    (p0 == p1) ? ((p0 >= 1) ? ((p0 <= 4) ? p0 : 0) : 0) : 0;

fn type_arithmetic(p0: int, p1: int) -> int =
    (p0 == 1) ? ((p1 == 1) ? 1 : 0) : 0;

fn type_order(p0: int, p1: int) -> int =
    (p0 == 1) ? ((p1 == 1) ? 2 : 0) : 0;

fn type_equality(p0: int, p1: int) -> int =
    (p0 == p1) ? ((tg_valid(p0) == 1) ? 2 : 0) : 0;

fn type_logical(p0: int, p1: int) -> int =
    (p0 == 2) ? ((p1 == 2) ? 2 : 0) : 0;

fn type_neg(p0: int) -> int =
    (p0 == 1) ? 1 : 0;

fn type_not(p0: int) -> int =
    (p0 == 2) ? 2 : 0;

fn type_conditional(p0: int, p1: int, p2: int) -> int =
    (p0 == 2) ? ((p1 == p2) ? ((tg_valid(p1) == 1) ? p1 : 0) : 0) : 0;

fn type_text_len(p0: int) -> int =
    (p0 == 3) ? 1 : 0;

fn type_text_at(p0: int, p1: int) -> int =
    (p0 == 3) ? ((p1 == 1) ? 1 : 0) : 0;

fn type_text_slice(p0: int, p1: int, p2: int) -> int =
    (p0 == 3) ? ((p1 == 1) ? ((p2 == 1) ? 3 : 0) : 0) : 0;

fn type_text_concat(p0: int, p1: int) -> int =
    (p0 == 3) ? ((p1 == 3) ? 3 : 0) : 0;

fn type_ints_len(p0: int) -> int =
    (p0 == 4) ? 1 : 0;

fn type_ints_get(p0: int, p1: int, p2: int) -> int =
    (p0 == 4) ? ((p1 == 1) ? ((p2 == 1) ? 1 : 0) : 0) : 0;

fn type_ints_concat(p0: int, p1: int) -> int =
    (p0 == 4) ? ((p1 == 4) ? 4 : 0) : 0;

fn type_ints_set(p0: int, p1: int, p2: int) -> int =
    (p0 == 4) ? ((p1 == 1) ? ((p2 == 1) ? 4 : 0) : 0) : 0;

fn tg_numeric(p0: int, p1: int, p2: int) -> int =
    (p0 == 1) ? ((tg_valid(p1) == 1) ? p1 : 0)
    : (p0 == 2) ? ((tg_valid(p1) == 1) ? p1 : 0)
    : (p0 == 3) ? type_arithmetic(p1, p2)
    : (p0 == 4) ? type_order(p1, p2)
    : (p0 == 5) ? type_equality(p1, p2)
    : (p0 == 6) ? type_logical(p1, p2)
    : 0;

fn tg_branch(p0: int, p1: int, p2: int, p3: int) -> int =
    (p0 == 7) ? type_neg(p1)
    : (p0 == 8) ? type_not(p1)
    : (p0 == 9) ? type_conditional(p1, p2, p3)
    : 0;

fn tg_text(p0: int, p1: int, p2: int, p3: int) -> int =
    (p0 == 10) ? type_text_len(p1)
    : (p0 == 11) ? type_text_at(p1, p2)
    : (p0 == 12) ? type_text_slice(p1, p2, p3)
    : (p0 == 13) ? type_text_concat(p1, p2)
    : 0;

fn tg_collection(p0: int, p1: int, p2: int, p3: int) -> int =
    (p0 == 14) ? type_ints_len(p1)
    : (p0 == 15) ? type_ints_get(p1, p2, p3)
    : (p0 == 16) ? type_ints_concat(p1, p2)
    : (p0 == 17) ? type_ints_set(p1, p2, p3)
    : 0;

fn tg_rule(p0: int, p1: int, p2: int, p3: int) -> int =
    (p0 <= 6) ? tg_numeric(p0, p1, p2)
    : (p0 <= 9) ? tg_branch(p0, p1, p2, p3)
    : (p0 <= 13) ? tg_text(p0, p1, p2, p3)
    : (p0 <= 17) ? tg_collection(p0, p1, p2, p3)
    : (p0 == 18) ? tg_same(p1, p2)
    : (p0 == 19) ? ((p1 == p2) ? ((tg_valid(p1) == 1) ? p1 : 0) : ((p1 == p3) ? ((tg_valid(p1) == 1) ? p1 : 0) : 0))
    : 0;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? tg_capacity(a1)
    : (mode == 1) ? tg_address(a1)
    : (mode == 2) ? tg_frame(a1, a2)
    : (mode == 3) ? tg_arity(a1)
    : (mode == 4) ? tg_valid(a1)
    : (mode == 5) ? tg_same(a1, a2)
    : (mode == 6) ? tg_numeric(a1, a2, a3)
    : (mode == 7) ? tg_branch(a1, a2, a3, a4)
    : (mode == 8) ? tg_text(a1, a2, a3, a4)
    : (mode == 9) ? tg_collection(a1, a2, a3, a4)
    : (mode == 10) ? tg_rule(a1, a2, a3, a4)
    : -1;
