fn sym_width(p0: int) -> int =
    (p0 == 4) ? 2 : (p0 == 7) ? 2 : 1;

fn sym_output(p0: int) -> int =
    (p0 == 1) ? 0 : (p0 == 4) ? 0 : (p0 == 5) ? 2 : 1;

fn sym_follow(p0: int) -> int =
    (p0 == 2) ? 2 : 0;

fn sym_trace_next(p0: int) -> int =
    (p0 == 200) ? 200
    : (p0 == 201) ? 201
    : (p0 == 104) ? 14
    : (p0 == 107) ? 10
    : (p0 >= 101) ? ((p0 <= 105) ? (p0 - 100) : 0)
    : (p0 >= 1) ? ((p0 <= 5) ? p0 : ((p0 >= 10) ? ((p0 <= 15) ? p0 : 0) : 0))
    : 0;

fn sym_trace_begin_mode(p0: int) -> int =
    (p0 >= 1) ? ((p0 <= 7) ? (100 + p0) : 200) : 200;

fn sym_trace_continue(p0: int, p1: int) -> int =
    (p1 == 3) ? 0
    : (p1 == 5) ? 201
    : (p0 >= 1) ? ((p0 <= 5) ? ((p1 == 2) ? (10 + p0) : p0) : 0)
    : 0;

fn sym_pg_workspace(p0: int) -> int = (p0 * 20) + 23;

fn sym_pg_token_capacity(p0: int) -> int = (7 * p0) + 15;

fn sym_frontend_token_base(p0: int) -> int = p0 + 3200;

fn sym_frontend_graph_base(p0: int) -> int = (p0 * 8) + 3215;

fn sym_frontend_total(p0: int) -> int = (p0 * 28) + 3238;

fn sym_frontend_node_words(p0: int) -> int = 5 * p0;

fn sym_dm_expect(p0: int) -> int =
    (p0 == 2) ? 1 : (p0 == 4) ? 1 : (p0 == 5) ? 1 : (p0 == 6) ? 1 : (p0 == 7) ? 1 : 0;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? sym_trace_begin_mode(a1)
    : (mode == 1) ? sym_width(a1)
    : (mode == 2) ? sym_output(a1)
    : (mode == 3) ? sym_follow(a1)
    : (mode == 4) ? sym_trace_next(a1)
    : (mode == 5) ? sym_trace_continue(a1, a2)
    : (mode == 6) ? sym_pg_workspace(a1)
    : (mode == 7) ? sym_pg_token_capacity(a1)
    : (mode == 8) ? sym_frontend_token_base(a1)
    : (mode == 9) ? sym_frontend_graph_base(a1)
    : (mode == 10) ? sym_frontend_total(a1)
    : (mode == 11) ? sym_frontend_node_words(a1)
    : (mode == 12) ? sym_dm_expect(a1)
    : -1;
