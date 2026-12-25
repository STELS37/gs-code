fn syntax_kind_valid(kind_code: int) -> int =
    (kind_code == 1) ? 1
    : (kind_code == 2) ? 2
    : (kind_code == 3) ? 3
    : 0;

fn syntax_rule_valid(kind_code: int, has_construction: int, dup_op: int, dup_token: int, has_conditional: int) -> int =
    (has_construction == 0) ? 10
    : (dup_op != 0) ? 11
    : (kind_code == 1) ? ((dup_token != 0) ? 12 : 1)
    : (kind_code == 2) ? ((dup_token != 0) ? 12 : 1)
    : (kind_code == 3) ? ((has_conditional != 0) ? 13 : 1)
    : 13;

fn syntax_table_target(kind_code: int, has_conditional: int) -> int =
    (kind_code == 1) ? 1
    : (kind_code == 2) ? 2
    : (kind_code == 3) ? ((has_conditional == 0) ? 3 : 0)
    : 0;

fn syntax_in_following(kind_code: int) -> int =
    (kind_code == 1) ? 1
    : (kind_code == 3) ? 1
    : 0;

fn syntax_token_len(kind_code: int, b_nonneg: int) -> int =
    (kind_code == 3) ? 1
    : (b_nonneg == 0) ? 1
    : 2;

fn syntax_has_chain(chain_flag: int) -> int =
    (chain_flag != 0) ? 1 : 0;

fn syntax_has_delimiter(kind_code: int) -> int =
    (kind_code == 3) ? 1 : 0;

fn syntax_finalize_ok(has_conditional: int) -> int =
    (has_conditional != 0) ? 1 : 0;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? syntax_kind_valid(a1)
    : (mode == 1) ? syntax_rule_valid(a1, a2, a3, a4, a5)
    : (mode == 2) ? syntax_table_target(a1, a2)
    : (mode == 3) ? syntax_in_following(a1)
    : (mode == 4) ? syntax_token_len(a1, a2)
    : (mode == 5) ? syntax_has_chain(a1)
    : (mode == 6) ? syntax_has_delimiter(a1)
    : (mode == 7) ? syntax_finalize_ok(a1)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
