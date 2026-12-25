fn grid_minimum() -> int = 220;
fn grid_gap() -> int = 16;

fn grid_required_raw(columns:int, minimum:int, gap:int) -> int =
  (columns * (minimum + gap)) - gap;

fn grid_required(columns:int, minimum:int, gap:int) -> int =
  (columns >= 1) ? ((minimum >= 1) ? grid_required_raw(columns, minimum, gap) : 0) : 0;

fn grid_span(requested:int, columns:int) -> int =
  (requested >= 1) ? ((columns >= 1) ? ((requested <= columns) ? requested : columns) : 0) : 0;

fn grid_skip(cursor:int, span:int, columns:int) -> int =
  (cursor < columns) ?
    ((span >= 1) ?
      ((span <= columns) ?
        (((cursor + span) <= columns) ? 0 : (columns - cursor)) : 999999) : 999999) : 999999;

fn validate_policy(columns:int, min_width:int) -> int =
  (columns >= 1) ? ((min_width >= 1) ? 1 : 0) : 0;

fn validate_child(span:int, columns:int) -> int =
  (span >= 1) ? ((span <= columns) ? 1 : 0) : 0;

fn can_fit(cand:int, high:int, minimum:int, spacing:int, avail:int) -> int =
  (cand <= high) ? ((grid_required_raw(cand, minimum, spacing) <= avail) ? 1 : 0) : 0;

fn sel_step1(r:int, high:int, minimum:int, spacing:int, avail:int) -> int =
  (can_fit(r + 1, high, minimum, spacing, avail) == 1) ? (r + 1) : r;

fn sel_step2(r:int, high:int, minimum:int, spacing:int, avail:int) -> int =
  (can_fit(r + 2, high, minimum, spacing, avail) == 1) ?
    sel_step1(r + 2, high, minimum, spacing, avail) :
    sel_step1(r, high, minimum, spacing, avail);

fn sel_step4(r:int, high:int, minimum:int, spacing:int, avail:int) -> int =
  (can_fit(r + 4, high, minimum, spacing, avail) == 1) ?
    sel_step2(r + 4, high, minimum, spacing, avail) :
    sel_step2(r, high, minimum, spacing, avail);

fn sel_step8(r:int, high:int, minimum:int, spacing:int, avail:int) -> int =
  (can_fit(r + 8, high, minimum, spacing, avail) == 1) ?
    sel_step4(r + 8, high, minimum, spacing, avail) :
    sel_step4(r, high, minimum, spacing, avail);

fn sel_step16(r:int, high:int, minimum:int, spacing:int, avail:int) -> int =
  (can_fit(r + 16, high, minimum, spacing, avail) == 1) ?
    sel_step8(r + 16, high, minimum, spacing, avail) :
    sel_step8(r, high, minimum, spacing, avail);

fn sel_step32(r:int, high:int, minimum:int, spacing:int, avail:int) -> int =
  (can_fit(r + 32, high, minimum, spacing, avail) == 1) ?
    sel_step16(r + 32, high, minimum, spacing, avail) :
    sel_step16(r, high, minimum, spacing, avail);

fn select_columns(avail:int, weight:int, limit:int, minimum:int, spacing:int) -> int =
  sel_step32(1, (weight < limit) ? weight : limit, minimum, spacing, avail);

fn placed_col(col:int, span:int, selected:int) -> int =
  (((col + span) <= selected) ? col : 0);

fn placed_row(row:int, col:int, span:int, selected:int) -> int =
  (((col + span) <= selected) ? row : (row + 1));

fn next_col(col:int, span:int, selected:int) -> int =
  ((placed_col(col, span, selected) + span) == selected) ? 0 : (placed_col(col, span, selected) + span);

fn next_row(row:int, col:int, span:int, selected:int) -> int =
  ((placed_col(col, span, selected) + span) == selected) ?
    (placed_row(row, col, span, selected) + 1) :
    placed_row(row, col, span, selected);

fn skip_unchanged(tracks_changed:int, is_dirty:int, row_eq:int, col_eq:int) -> int =
  (tracks_changed == 0) ? ((is_dirty == 0) ? ((row_eq == 1) ? ((col_eq == 1) ? 1 : 0) : 0) : 0) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? grid_minimum() :
  (mode == 1) ? grid_gap() :
  (mode == 2) ? grid_required(a, b, c) :
  (mode == 3) ? grid_span(a, b) :
  (mode == 4) ? grid_skip(a, b, c) :
  (mode == 5) ? validate_policy(a, b) :
  (mode == 6) ? validate_child(a, b) :
  (mode == 7) ? select_columns(a, b, c, d, e) :
  (mode == 8) ? placed_col(a, b, c) :
  (mode == 9) ? placed_row(a, b, c, d) :
  (mode == 10) ? next_col(a, b, c) :
  (mode == 11) ? next_row(a, b, c, d) :
  (mode == 12) ? skip_unchanged(a, b, c, d) : 0;
