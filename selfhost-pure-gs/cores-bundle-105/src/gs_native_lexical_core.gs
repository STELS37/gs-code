fn is_ws(c: int) -> int =
    (c >= 9) ? ((c <= 13) ? 1 : ((c == 32) ? 1 : ((c == 160) ? 1 : ((c == 5760) ? 1 : ((c >= 8192) ? ((c <= 8202) ? 1 : ((c == 8232) ? 1 : ((c == 8233) ? 1 : ((c == 8239) ? 1 : ((c == 8287) ? 1 : ((c == 12288) ? 1 : ((c == 65279) ? 1 : 0))))))) : 0))))) : 0;

fn is_alpha(c: int) -> int =
    (c >= 65) ? ((c <= 90) ? 1 : ((c >= 97) ? ((c <= 122) ? 1 : ((c == 95) ? 1 : 0)) : ((c == 95) ? 1 : 0))) : 0;

fn is_digit(c: int) -> int =
    (c >= 48) ? ((c <= 57) ? 1 : 0) : 0;

fn is_punct(c: int) -> int =
    (c == 40) ? 1 : (c == 41) ? 1 : (c == 43) ? 1 : (c == 42) ? 1 : (c == 45) ? 1
    : (c == 33) ? 1 : (c == 60) ? 1 : (c == 62) ? 1 : (c == 44) ? 1 : (c == 58) ? 1
    : (c == 59) ? 1 : (c == 61) ? 1 : (c == 63) ? 1 : 0;

fn lexical_class(p0: int) -> int =
    (is_ws(p0) == 1) ? 1
    : (is_alpha(p0) == 1) ? 2
    : (is_digit(p0) == 1) ? 3
    : (is_punct(p0) == 1) ? 4
    : 0;

fn lexical_pair(p0: int, p1: int) -> int =
    (p1 == 62) ? ((p0 == 45) ? 1 : ((p0 == 61) ? 1 : 0))
    : (p1 == 61) ? ((p0 == 61) ? 1 : ((p0 == 33) ? 1 : ((p0 == 60) ? 1 : ((p0 == 62) ? 1 : 0))))
    : (p0 == 38) ? ((p1 == 38) ? 1 : 0)
    : (p0 == 124) ? ((p1 == 124) ? 1 : 0)
    : 0;

fn lexical_singleton(p0: int) -> int =
    (p0 == 5) ? 46 : (p0 == 6) ? 34 : (p0 == 7) ? 92 : (p0 == 8) ? 47 : (p0 == 9) ? 10 : -1;

fn lexical_symbol(p0: int) -> int =
    (p0 < 0) ? 10
    : (p0 == 46) ? 5
    : (p0 == 34) ? 6
    : (p0 == 92) ? 7
    : (p0 == 47) ? 8
    : (p0 == 10) ? 9
    : lexical_class(p0);

fn lexical_prefix_s(s0: int, p0: int) -> int =
    (s0 == 1) ? 1
    : (s0 == 9) ? 1
    : (s0 == 6) ? 5
    : (s0 == 2) ? 2
    : (s0 == 3) ? 3
    : (s0 == 8) ? 8
    : (lexical_pair(p0, 62) == 1) ? 8
    : (lexical_pair(p0, 61) == 1) ? 8
    : (lexical_pair(p0, 38) == 1) ? 8
    : (lexical_pair(p0, 124) == 1) ? 8
    : (s0 == 4) ? 6
    : 0;

fn lexical_prefix(p0: int) -> int =
    lexical_prefix_s(lexical_symbol(p0), p0);

fn lexical_start_s(s0: int, s1: int, p0: int, p1: int) -> int =
    (s0 == 8) ? (
        (s1 == 8) ? ((lexical_symbol(p1) == 8) ? 4 : ((lexical_pair(p0, p1) == 1) ? 7 : 0))
        : (lexical_pair(p0, p1) == 1) ? 7
        : (s1 == 4) ? 6
        : 0
    ) : s0;

fn lexical_start(p0: int, p1: int) -> int =
    lexical_start_s(lexical_prefix(p0), lexical_symbol(p0), p0, p1);

fn lexical_width(p0: int) -> int =
    (p0 == 4) ? 2 : (p0 == 7) ? 2 : 1;

fn lexical_output(p0: int) -> int =
    (p0 == 1) ? 0 : (p0 == 4) ? 0 : (p0 == 5) ? 2 : 1;

fn lexical_span(p0: int, p1: int) -> int =
    (p0 == 1) ? ((p1 == 1) ? 1 : ((p1 == 9) ? 1 : 0))
    : (p0 == 2) ? ((p1 == 2) ? 1 : ((p1 == 3) ? 1 : ((p1 == 5) ? 4 : 0)))
    : (p0 == 3) ? ((p1 == 3) ? 1 : 0)
    : (p0 == 4) ? ((p1 == 9) ? 0 : ((p1 == 10) ? 0 : 1))
    : (p0 == 5) ? ((p1 == 10) ? 5 : ((p1 == 6) ? 3 : ((p1 == 7) ? 2 : 1)))
    : 0;

fn lexical_follow(p0: int) -> int =
    (p0 == 2) ? 2 : 0;

fn lexical_trace_next(p0: int) -> int =
    (p0 == 200) ? p0
    : (p0 == 201) ? p0
    : (p0 == 104) ? 14
    : (p0 == 107) ? 10
    : (p0 >= 101) ? ((p0 <= 105) ? (p0 - 100) : 0)
    : (p0 >= 1) ? ((p0 <= 5) ? p0 : ((p0 >= 10) ? ((p0 <= 15) ? p0 : 0) : 0))
    : 0;

fn lexical_trace_begin_mode(p0: int) -> int =
    (p0 >= 1) ? ((p0 <= 7) ? (100 + p0) : 200) : 200;

fn lexical_trace_begin(p0: int, p1: int) -> int =
    lexical_trace_begin_mode(lexical_start(p0, p1));

fn lexical_trace_action(p0: int, p1: int, p2: int) -> int =
    (lexical_span(p0, lexical_symbol(p1)) == 4) ? lexical_follow(lexical_symbol(p2))
    : lexical_span(p0, lexical_symbol(p1));

fn lexical_trace_continue(p0: int, p1: int) -> int =
    (p1 == 3) ? 0
    : (p1 == 5) ? 201
    : (p0 >= 1) ? ((p0 <= 5) ? ((p1 == 2) ? (10 + p0) : p0) : 0)
    : 0;

fn lexical_trace_apply(p0: int, p1: int, p2: int) -> int =
    (p0 == 200) ? p0
    : (p0 == 201) ? p0
    : (p1 < 0) ? ((p0 == 5) ? 201 : ((p0 == 15) ? 201 : 0))
    : (p0 >= 10) ? ((p0 <= 15) ? (p0 - 10) : lexical_trace_begin(p1, p2))
    : (p0 < 1) ? lexical_trace_begin(p1, p2)
    : (p0 > 5) ? lexical_trace_begin(p1, p2)
    : (lexical_trace_action(p0, p1, p2) == 0) ? lexical_trace_begin(p1, p2)
    : lexical_trace_continue(p0, lexical_trace_action(p0, p1, p2));

fn lexical_trace_mark(p0: int, p1: int, p2: int) -> int =
    lexical_trace_apply(lexical_trace_next(p0), p1, p2);

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? lexical_class(a1)
    : (mode == 1) ? lexical_pair(a1, a2)
    : (mode == 2) ? lexical_singleton(a1)
    : (mode == 3) ? lexical_symbol(a1)
    : (mode == 4) ? lexical_prefix(a1)
    : (mode == 5) ? lexical_start(a1, a2)
    : (mode == 6) ? lexical_width(a1)
    : (mode == 7) ? lexical_output(a1)
    : (mode == 8) ? lexical_span(a1, a2)
    : (mode == 9) ? lexical_follow(a1)
    : (mode == 10) ? lexical_trace_next(a1)
    : (mode == 11) ? lexical_trace_begin_mode(a1)
    : (mode == 12) ? lexical_trace_begin(a1, a2)
    : (mode == 13) ? lexical_trace_action(a1, a2, a3)
    : (mode == 14) ? lexical_trace_continue(a1, a2)
    : (mode == 15) ? lexical_trace_apply(a1, a2, a3)
    : (mode == 16) ? lexical_trace_mark(a1, a2, a3)
    : -1;
