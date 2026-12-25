fn source_view_anchor_advance(p0: int, p1: int, p2: int, p3: int) -> int =
    (p1 >= 0) ? (((p0 + p1) <= p2) ? ((p3 == 1) ? (p0 + p1) : p0) : p0) : p0;

fn source_view_scope_stage(p0: int, p1: int) -> int =
    (p1 == 1) ? 0
    : (p1 == 0) ? p0
    : (p0 == 0) ? ((p1 == 3) ? 1 : 2)
    : 2;

fn source_view_offset_advance(p0: int, p1: int, p2: int, p3: int) -> int =
    (p1 >= 0) ? (((p0 + p1) < p2) ? ((p3 == 1) ? (p0 + p1) : p0) : p0) : p0;

fn source_view_offset_position(p0: int, p1: int, p2: int, p3: int) -> int =
    (p0 < p3) ? p1 : ((p0 + p2) - p3);

fn source_view_offset_clamp(p0: int, p1: int) -> int =
    (p0 < 0) ? 0 : (p1 < 0) ? 0 : (p0 > p1) ? p1 : p0;

fn source_view_preference_finish(p0: int) -> int =
    (p0 < 0) ? 0 : p0;

fn source_view_overlay_conflict(p0: int, p1: int, p2: int) -> int =
    (p0 == 1) ? ((p1 == 0) ? ((p2 == 0) ? 1 : 0) : 0) : 0;

fn source_view_builtin_vocab_count() -> int = 233;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? source_view_anchor_advance(a1, a2, a3, a4)
    : (mode == 1) ? source_view_scope_stage(a1, a2)
    : (mode == 2) ? source_view_offset_advance(a1, a2, a3, a4)
    : (mode == 3) ? source_view_offset_position(a1, a2, a3, a4)
    : (mode == 4) ? source_view_offset_clamp(a1, a2)
    : (mode == 5) ? source_view_preference_finish(a1)
    : (mode == 6) ? source_view_overlay_conflict(a1, a2, a3)
    : (mode == 7) ? source_view_builtin_vocab_count()
    : -1;
