fn xc_region_size(p0: int) -> int =
    (35 * p0) + 64;

fn xc_slot_offset(p0: int) -> int =
    32 + (3 * p0);

fn xc_table_size(p0: int) -> int =
    (83 * p0) + 64;

fn xc_reg_slot(p0: int) -> int =
    (2 * p0) + 30;

fn xc_is_caller_saved(p0: int) -> int =
    (p0 == 7) ? 1
    : (p0 == 6) ? 1
    : (p0 == 2) ? 1
    : (p0 == 1) ? 1
    : (p0 == 8) ? 1
    : (p0 == 9) ? 1
    : 0;

fn xc_op_arity(p0: int) -> int =
    (p0 == 1) ? 0
    : (p0 == 2) ? 0
    : (p0 == 17) ? 0
    : (p0 == 18) ? 0
    : (p0 == 6) ? 1
    : (p0 == 15) ? 1
    : (p0 == 16) ? 3
    : (p0 == 42) ? 4
    : (p0 == 43) ? 4
    : (p0 == 51) ? 4
    : (p0 == 52) ? 4
    : (p0 >= 3) ? ((p0 <= 14) ? 2 : -1)
    : -1;

fn xc_cc(p0: int) -> int =
    (p0 == 7) ? 156
    : (p0 == 8) ? 158
    : (p0 == 9) ? 159
    : (p0 == 10) ? 157
    : (p0 == 11) ? 148
    : (p0 == 15) ? 148
    : 149;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? xc_cc(a1)
    : (mode == 1) ? xc_region_size(a1)
    : (mode == 2) ? xc_slot_offset(a1)
    : (mode == 3) ? xc_table_size(a1)
    : (mode == 4) ? xc_reg_slot(a1)
    : (mode == 5) ? xc_is_caller_saved(a1)
    : (mode == 6) ? xc_op_arity(a1)
    : -1;
