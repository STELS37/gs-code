fn coord_slot_count(type_kind: int, child_sum: int, all_ok: int) -> int =
    (type_kind == 1) ? 1
    : (type_kind == 2) ? 1
    : (type_kind == 3) ? 2
    : (type_kind == 4) ? 2
    : (type_kind == 5) ? ((all_ok != 0) ? (1 + child_sum) : 0)
    : (type_kind == 6) ? ((all_ok != 0) ? child_sum : 0)
    : 0;

fn coord_max_tag(case_count: int) -> int =
    (case_count > 0) ? (case_count - 1) : 0;

fn coord_span_role(role_code: int) -> int =
    (role_code == 1) ? 1
    : (role_code == 2) ? 2
    : 0;

fn coord_step_action(key_kind: int, tag_eq: int, field_found: int) -> int =
    (key_kind == 1) ? 1
    : (key_kind == 2) ? ((tag_eq != 0) ? 2 : 3)
    : (key_kind == 3) ? 4
    : (key_kind == 4) ? 4
    : (key_kind == 5) ? ((field_found != 0) ? 2 : 9)
    : 9;

fn coord_is_scalar(type_kind: int) -> int =
    (type_kind == 1) ? 1
    : (type_kind == 2) ? 1
    : 0;

fn coord_is_span(type_kind: int) -> int =
    (type_kind == 3) ? 1
    : (type_kind == 4) ? 1
    : 0;

fn coord_path_delta(key_kind: int) -> int =
    (key_kind == 2) ? 2
    : (key_kind < 1) ? 0
    : (key_kind > 5) ? 0
    : 1;

fn coord_valid_kind(type_kind: int) -> int =
    (type_kind < 1) ? 0
    : (type_kind > 6) ? 0
    : 1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? coord_slot_count(a1, a2, a3)
    : (mode == 1) ? coord_max_tag(a1)
    : (mode == 2) ? coord_span_role(a1)
    : (mode == 3) ? coord_step_action(a1, a2, a3)
    : (mode == 4) ? coord_is_scalar(a1)
    : (mode == 5) ? coord_is_span(a1)
    : (mode == 6) ? coord_path_delta(a1)
    : (mode == 7) ? coord_valid_kind(a1)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
