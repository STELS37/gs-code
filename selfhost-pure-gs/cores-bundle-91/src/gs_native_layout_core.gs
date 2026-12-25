fn grid_minimum() -> int = 220;

fn grid_gap() -> int = 16;

fn grid_required(columns: int, minimum: int, gap: int) -> int =
    (columns < 1) ? -1
    : (minimum < 1) ? -1
    : (gap < 0) ? -1
    : ((columns * (minimum + gap)) - gap);

fn grid_span(requested: int, columns: int) -> int =
    (requested < 1) ? -1
    : (columns < 1) ? -1
    : (requested <= columns) ? requested
    : columns;

fn grid_skip(cursor: int, span: int, columns: int) -> int =
    (cursor < 0) ? -1
    : (cursor >= columns) ? -1
    : (span < 1) ? -1
    : (span > columns) ? -1
    : ((cursor + span) <= columns) ? 0
    : (columns - cursor);

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? grid_minimum()
    : (mode == 1) ? grid_gap()
    : (mode == 2) ? grid_required(a1, a2, a3)
    : (mode == 3) ? grid_span(a1, a2)
    : (mode == 4) ? grid_skip(a1, a2, a3)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
