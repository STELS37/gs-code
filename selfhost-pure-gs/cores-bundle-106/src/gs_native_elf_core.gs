fn elf_header_len() -> int = 70;
fn elf_header_pairs() -> int = 35;
fn elf_header_width() -> int = 176;
fn elf_transfer_len() -> int = 40;
fn elf_transfer_width() -> int = 43;
fn elf_args_len(p0: int) -> int = (p0 <= 0) ? 0 : (p0 >= 6) ? 29 : ((5 * p0) - 1);
fn elf_frame_len() -> int = 4;
fn elf_guard_len() -> int = 8;
fn elf_guard_width() -> int = 14;
fn elf_result_len() -> int = 6;
fn elf_result_width() -> int = 9;
fn elf_exit_len() -> int = 14;
fn elf_plan_len(p0: int, p1: int) -> int = (1 + ((p0 > 0) ? 1 : 0)) + ((p1 == 1) ? 2 : 0) + 6;
fn elf_effect_filter_len(p0: int, p1: int) -> int = (16 + ((p0 == 1) ? 32 : 0)) + 32 + ((p1 == 1) ? 128 : 0) + 12;
fn elf_effect_setup_len() -> int = 79;
fn elf_effect_setup_width() -> int = 91;

fn elf_frame_at(p0: int) -> int =
    (p0 == 0) ? 72 : (p0 == 1) ? 131 : (p0 == 2) ? 236 : (p0 == 3) ? 48 : 0;

fn elf_guard_at(p0: int) -> int =
    (p0 == 0) ? 232 : (p0 == 1) ? -2 : (p0 == 2) ? 72 : (p0 == 3) ? 133
    : (p0 == 4) ? 192 : (p0 == 5) ? 15 : (p0 == 6) ? 132 : (p0 == 7) ? -4 : 0;

fn elf_result_at(p0: int) -> int =
    (p0 == 0) ? 232 : (p0 == 1) ? -3 : (p0 == 2) ? 72 : (p0 == 3) ? 137
    : (p0 == 4) ? 4 : (p0 == 5) ? 36 : 0;

fn elf_exit_at(p0: int, p1: int) -> int =
    (p1 == 0) ? 191 : (p1 == 1) ? p0 : (p1 == 2) ? 0 : (p1 == 3) ? 0 : (p1 == 4) ? 0
    : (p1 == 5) ? 184 : (p1 == 6) ? 60 : (p1 == 7) ? 0 : (p1 == 8) ? 0 : (p1 == 9) ? 0
    : (p1 == 10) ? 15 : (p1 == 11) ? 5 : (p1 == 12) ? 15 : (p1 == 13) ? 11 : 0;

fn elf_args_at(p0: int, p1: int) -> int =
    (p1 < 0) ? 0
    : (p1 >= elf_args_len(p0)) ? 0
    : (p1 == 0) ? 72 : (p1 == 1) ? 139 : (p1 == 2) ? 60 : (p1 == 3) ? 36
    : (p1 == 4) ? 72 : (p1 == 5) ? 139 : (p1 == 6) ? 116 : (p1 == 7) ? 36 : (p1 == 8) ? 8
    : (p1 == 9) ? 72 : (p1 == 10) ? 139 : (p1 == 11) ? 84 : (p1 == 12) ? 36 : (p1 == 13) ? 16
    : (p1 == 14) ? 72 : (p1 == 15) ? 139 : (p1 == 16) ? 76 : (p1 == 17) ? 36 : (p1 == 18) ? 24
    : (p1 == 19) ? 76 : (p1 == 20) ? 139 : (p1 == 21) ? 68 : (p1 == 22) ? 36 : (p1 == 23) ? 32
    : (p1 == 24) ? 76 : (p1 == 25) ? 139 : (p1 == 26) ? 76 : (p1 == 27) ? 36 : (p1 == 28) ? 40
    : 0;

fn elf_plan_tail(off: int, p2: int) -> int =
    (p2 == (1 + off)) ? 2
    : (p2 == (2 + off)) ? 4
    : (p2 == (3 + off)) ? 5
    : (p2 == (4 + off)) ? 6
    : (p2 == (5 + off)) ? 7
    : (p2 == (6 + off)) ? 8
    : 9;

fn elf_plan_at_rest(has_p0: int, p1: int, p2: int) -> int =
    (p1 == 1) ? ((p2 == (1 + has_p0)) ? 2 : (p2 == (2 + has_p0)) ? 3 : elf_plan_tail(has_p0 + 2, p2))
    : elf_plan_tail(has_p0, p2);

fn elf_plan_at(p0: int, p1: int, p2: int) -> int =
    (p2 == 0) ? 0
    : (p0 > 0) ? ((p2 == 1) ? 1 : elf_plan_at_rest(1, p1, p2))
    : elf_plan_at_rest(0, p1, p2);

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? elf_header_len()
    : (mode == 1) ? elf_header_pairs()
    : (mode == 2) ? elf_header_width()
    : (mode == 3) ? elf_transfer_len()
    : (mode == 4) ? elf_transfer_width()
    : (mode == 5) ? elf_args_len(a1)
    : (mode == 6) ? elf_frame_len()
    : (mode == 7) ? elf_guard_len()
    : (mode == 8) ? elf_guard_width()
    : (mode == 9) ? elf_result_len()
    : (mode == 10) ? elf_result_width()
    : (mode == 11) ? elf_exit_len()
    : (mode == 12) ? elf_plan_len(a1, a2)
    : (mode == 13) ? elf_effect_filter_len(a1, a2)
    : (mode == 14) ? elf_effect_setup_len()
    : (mode == 15) ? elf_effect_setup_width()
    : (mode == 16) ? elf_frame_at(a1)
    : (mode == 17) ? elf_guard_at(a1)
    : (mode == 18) ? elf_result_at(a1)
    : (mode == 19) ? elf_exit_at(a1, a2)
    : (mode == 20) ? elf_args_at(a1, a2)
    : (mode == 21) ? elf_plan_at(a1, a2, a3)
    : -1;
