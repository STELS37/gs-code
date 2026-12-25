fn nf_lexical_class_ws2(p0: int) -> int =
    (p0 == 8232) ? 1
    : (p0 == 8233) ? 1
    : (p0 == 8239) ? 1
    : (p0 == 8287) ? 1
    : (p0 == 12288) ? 1
    : (p0 == 65279) ? 1
    : 0;

fn nf_lexical_class_ws(p0: int) -> int =
    (p0 == 32) ? 1
    : (p0 == 160) ? 1
    : (p0 == 5760) ? 1
    : (p0 >= 8192) ? ((p0 <= 8202) ? 1 : nf_lexical_class_ws2(p0))
    : nf_lexical_class_ws2(p0);

fn nf_lexical_class_id2(p0: int) -> int =
    (p0 >= 97) ? ((p0 <= 122) ? 2 : ((p0 == 95) ? 2 : 0))
    : (p0 == 95) ? 2
    : 0;

fn nf_lexical_class_id(p0: int) -> int =
    (p0 >= 65) ? ((p0 <= 90) ? 2 : nf_lexical_class_id2(p0))
    : nf_lexical_class_id2(p0);

fn nf_lexical_class_num(p0: int) -> int =
    (p0 >= 48) ? ((p0 <= 57) ? 3 : 0) : 0;

fn nf_lexical_class_punct(p0: int) -> int =
    (p0 == 40) ? 4
    : (p0 == 41) ? 4
    : (p0 == 43) ? 4
    : (p0 == 42) ? 4
    : (p0 == 45) ? 4
    : (p0 == 33) ? 4
    : (p0 == 60) ? 4
    : (p0 == 62) ? 4
    : (p0 == 44) ? 4
    : (p0 == 58) ? 4
    : (p0 == 59) ? 4
    : (p0 == 61) ? 4
    : (p0 == 63) ? 4
    : 0;

fn nf_lexical_class_full2(p0: int) -> int =
    (nf_lexical_class_ws(p0) == 1) ? 1
    : (nf_lexical_class_id(p0) == 2) ? 2
    : (nf_lexical_class_num(p0) == 3) ? 3
    : nf_lexical_class_punct(p0);

fn nf_lexical_class_full(p0: int) -> int =
    (p0 >= 9) ? ((p0 <= 13) ? 1 : nf_lexical_class_full2(p0))
    : nf_lexical_class_full2(p0);

fn nf_lexical_singleton(p0: int) -> int =
    (p0 == 5) ? 46
    : (p0 == 6) ? 34
    : (p0 == 7) ? 92
    : (p0 == 8) ? 47
    : (p0 == 9) ? 10
    : -1;

fn nf_lexical_width(p0: int) -> int =
    (p0 == 4) ? 2 : (p0 == 7) ? 2 : 1;

fn nf_lexical_output(p0: int) -> int =
    (p0 == 1) ? 0 : (p0 == 4) ? 0 : (p0 == 5) ? 2 : 1;

fn nf_lexical_follow(p0: int) -> int =
    (p0 == 2) ? 2 : 0;

fn nf_pg_workspace(p0: int) -> int =
    (p0 * 20) + 23;

fn nf_pg_punctuation(p0: int, p1: int) -> int =
    (p0 < 0) ? -1
    : (p0 >= 128) ? -1
    : (p1 < 0) ? (p0 * 5)
    : (p1 == 61) ? ((p0 * 5) + 1)
    : (p1 == 62) ? ((p0 * 5) + 2)
    : (p1 == 38) ? ((p0 * 5) + 3)
    : (p1 == 124) ? ((p0 * 5) + 4)
    : -1;

fn nf_pg_token_capacity(p0: int) -> int =
    (7 * p0) + 15;

fn nf_frontend_grammar_words() -> int = 3200;

fn nf_frontend_token_base(p0: int) -> int = p0 + 3200;

fn nf_frontend_graph_base(p0: int) -> int = (p0 * 8) + 3215;

fn nf_frontend_total(p0: int) -> int = (p0 * 28) + 3238;

fn nf_frontend_node_words(p0: int) -> int = 5 * p0;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? nf_frontend_total(a1)
    : (mode == 1) ? nf_frontend_grammar_words()
    : (mode == 2) ? nf_frontend_token_base(a1)
    : (mode == 3) ? nf_frontend_graph_base(a1)
    : (mode == 4) ? nf_frontend_node_words(a1)
    : (mode == 5) ? nf_pg_workspace(a1)
    : (mode == 6) ? nf_pg_token_capacity(a1)
    : (mode == 7) ? nf_pg_punctuation(a1, a2)
    : (mode == 8) ? nf_lexical_class_full(a1)
    : (mode == 9) ? nf_lexical_singleton(a1)
    : (mode == 10) ? nf_lexical_width(a1)
    : (mode == 11) ? nf_lexical_output(a1)
    : (mode == 12) ? nf_lexical_follow(a1)
    : -1;
