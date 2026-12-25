fn cmd_len(id: int) -> int =
    (id == 0) ? 14 : (id == 1) ? 7 : (id == 2) ? 5 : (id == 3) ? 7
    : (id == 4) ? 33 : (id == 5) ? 5 : (id == 6) ? 5 : (id == 7) ? 31
    : (id == 8) ? 5 : (id == 9) ? 19 : (id == 10) ? 21 : (id == 11) ? 20
    : (id == 12) ? 3 : (id == 13) ? 35 : (id == 14) ? 11 : (id == 15) ? 6
    : (id == 16) ? 39 : (id == 17) ? 31 : (id == 18) ? 55 : (id == 19) ? 36
    : (id == 20) ? 7 : (id == 21) ? 50 : -1;

fn cmd_three(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 131 : (i == 2) ? 248 : (i == 3) ? 3
    : (i == 4) ? 15 : (i == 5) ? 133 : (i == 6) ? -2 : -1;

fn cmd_path(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 139 : (i == 2) ? 180 : (i == 3) ? 36 : (i == 4) ? -1 : -1;

fn cmd_stdin(i: int) -> int =
    (i == 0) ? 102 : (i == 1) ? 131 : (i == 2) ? 62 : (i == 3) ? 45
    : (i == 4) ? 15 : (i == 5) ? 132 : (i == 6) ? -2 : -1;

fn cmd_count(i: int) -> int =
    (i == 0) ? 184 : (i == 1) ? -1 : (i == 2) ? 72 : (i == 3) ? 41 : (i == 4) ? 208 : -1;

fn cmd_map_ptr(i: int) -> int =
    (i == 0) ? 76 : (i == 1) ? 137 : (i == 2) ? 232 : -1;

fn cmd_two(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 131 : (i == 2) ? 248 : (i == 3) ? 2
    : (i == 4) ? 15 : (i == 5) ? 133 : (i == 6) ? -2 : -1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? cmd_len(a1)
    : (mode == 1) ? cmd_three(a1)
    : (mode == 2) ? cmd_path(a1)
    : (mode == 3) ? cmd_stdin(a1)
    : (mode == 4) ? cmd_count(a1)
    : (mode == 5) ? cmd_map_ptr(a1)
    : (mode == 6) ? cmd_two(a1)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
