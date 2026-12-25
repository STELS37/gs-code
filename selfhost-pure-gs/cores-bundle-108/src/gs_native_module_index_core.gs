fn mi_dm_expect(p0: int) -> int =
    (p0 == 2) ? 1
    : (p0 == 4) ? 1
    : (p0 == 5) ? 1
    : (p0 == 6) ? 1
    : (p0 == 7) ? 1
    : 0;

fn mi_pg_workspace(p0: int) -> int =
    (p0 * 20) + 23;

fn mi_pg_token_capacity(p0: int) -> int =
    (7 * p0) + 15;

fn mi_frontend_grammar_words() -> int = 3200;

fn mi_frontend_token_base(p0: int) -> int = p0 + 3200;

fn mi_frontend_graph_base(p0: int) -> int = (p0 * 8) + 3215;

fn mi_frontend_total(p0: int) -> int = (p0 * 28) + 3238;

fn mi_frontend_node_words(p0: int) -> int = 5 * p0;

fn mi_lexical_width(p0: int) -> int =
    (p0 == 4) ? 2 : (p0 == 7) ? 2 : 1;

fn mi_lexical_output(p0: int) -> int =
    (p0 == 1) ? 0 : (p0 == 4) ? 0 : (p0 == 5) ? 2 : 1;

fn mi_lexical_follow(p0: int) -> int =
    (p0 == 2) ? 2 : 0;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? (mi_dm_expect(a1) + mi_pg_token_capacity(a1))
    : (mode == 1) ? mi_dm_expect(a1)
    : (mode == 2) ? mi_pg_workspace(a1)
    : (mode == 3) ? mi_pg_token_capacity(a1)
    : (mode == 4) ? mi_frontend_grammar_words()
    : (mode == 5) ? mi_frontend_token_base(a1)
    : (mode == 6) ? mi_frontend_graph_base(a1)
    : (mode == 7) ? mi_frontend_total(a1)
    : (mode == 8) ? mi_frontend_node_words(a1)
    : (mode == 9) ? mi_lexical_width(a1)
    : (mode == 10) ? mi_lexical_output(a1)
    : (mode == 11) ? mi_lexical_follow(a1)
    : -1;
