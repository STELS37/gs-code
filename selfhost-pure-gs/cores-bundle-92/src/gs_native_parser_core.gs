fn parser_atom(p0: int, p1: int, p2: int) -> int =
    (p0 == 7) ? 10
    : (p0 >= 1)
      ? ((p0 <= 4) ? p0
         : (p0 == 5)
           ? ((p1 != 0) ? 5
              : ((p2 >= 1) ? ((p2 <= 3) ? (p2 + 6) : 0) : 0))
           : (p0 == 6) ? 6
           : (p1 != 0)
             ? ((p2 >= 1) ? ((p2 <= 3) ? (p2 + 6) : 0) : 0)
             : 0)
      : (p1 != 0)
        ? ((p2 >= 1) ? ((p2 <= 3) ? (p2 + 6) : 0) : 0)
        : 0;

fn parser_follow(p0: int, p1: int) -> int =
    (p1 >= p0) ? 1 : 0;

fn parser_group(i: int) -> int =
    (i == 0) ? 0 : (i == 1) ? 41 : (i == 2) ? 1 : (i == 3) ? 2 : -1;

fn parser_call_iteration(i: int) -> int =
    (i == 0) ? 1 : (i == 1) ? 2 : (i == 2) ? 1 : (i == 3) ? 1 : (i == 4) ? 0 : (i == 5) ? 1 : (i == 6) ? 1 : -1;

fn parser_call_primitive(i: int) -> int =
    (i >= 0) ? ((i <= 4) ? 0 : -1) : -1;

fn parser_call_direct(i: int) -> int =
    (i == 0) ? 2 : (i == 1) ? 1 : (i == 2) ? 0 : (i == 3) ? 0 : (i == 4) ? 0 : -1;

fn parser_argument(p0: int, p1: int) -> int =
    (p0 == 0) ? ((p1 == 1) ? 0 : 1)
    : (p0 == 1) ? ((p1 == 2) ? 2 : 0)
    : 0;

fn parser_continue(p0: int, p1: int) -> int =
    (p0 == 0) ? ((p1 != 0) ? 1 : 0) : 0;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? parser_atom(a1, a2, a3)
    : (mode == 1) ? parser_follow(a1, a2)
    : (mode == 2) ? parser_group(a1)
    : (mode == 3) ? parser_call_iteration(a1)
    : (mode == 4) ? parser_call_primitive(a1)
    : (mode == 5) ? parser_call_direct(a1)
    : (mode == 6) ? parser_argument(a1, a2)
    : (mode == 7) ? parser_continue(a1, a2)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
