/// Exact geometry primitives. Toolkit-independent logical units.
fn grid_minimum() -> int ensures result == 220 = 220;
/// Return default grid layout gap size.
fn grid_gap() -> int ensures result == 16 = 16;

/// A width threshold is a polynomial equality. Comparing it against the
/// measured width is a separate integer comparison at the target boundary.
fn grid_required(columns:int,minimum:int,gap:int) -> int
  requires columns >= 1 && minimum >= 1 && gap >= 0
  ensures result == columns * minimum + (columns - 1) * gap
  = columns * (minimum + gap) - gap;

/// Clamp requested column span to available grid columns.
fn grid_span(requested:int,columns:int) -> int
  requires requested >= 1 && columns >= 1
  ensures result >= 1 && result <= columns && result <= requested
  ensures requested <= columns ? result == requested : result == columns
  = requested <= columns ? requested : columns;

/// Compute column skip needed to wrap span onto next grid row.
/// Compare against the remaining columns: cursor + span can exceed signed int
/// even when both input counts satisfy the contract.
fn grid_skip(cursor:int,span:int,columns:int) -> int
  requires cursor >= 0 && cursor < columns && span >= 1 && span <= columns
  ensures result >= 0 && result <= columns
  ensures span <= columns - cursor ? result == 0 : result == columns - cursor
  = span <= columns - cursor ? 0 : columns - cursor;
