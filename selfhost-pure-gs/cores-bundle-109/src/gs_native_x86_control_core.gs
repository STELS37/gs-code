fn xctrl_region_size(p0: int) -> int =
    (35 * p0) + 64;

fn xctrl_table_size(p0: int) -> int =
    (83 * p0) + 64;

fn xctrl_is_caller_saved(p0: int) -> int =
    (p0 == 7) ? 1
    : (p0 == 6) ? 1
    : (p0 == 2) ? 1
    : (p0 == 1) ? 1
    : (p0 == 8) ? 1
    : (p0 == 9) ? 1
    : 0;

fn xctrl_cc(p0: int) -> int =
    (p0 == 7) ? 156
    : (p0 == 8) ? 158
    : (p0 == 9) ? 159
    : (p0 == 10) ? 157
    : (p0 == 11) ? 148
    : (p0 == 15) ? 148
    : 149;

fn xctrl_arg_reg(p0: int) -> int =
    (p0 == 0) ? 7
    : (p0 == 1) ? 6
    : (p0 == 2) ? 2
    : (p0 == 3) ? 1
    : (p0 == 4) ? 8
    : 9;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? xctrl_arg_reg(a1)
    : (mode == 1) ? xctrl_region_size(a1)
    : (mode == 2) ? xctrl_table_size(a1)
    : (mode == 3) ? xctrl_is_caller_saved(a1)
    : (mode == 4) ? xctrl_cc(a1)
    : -1;
