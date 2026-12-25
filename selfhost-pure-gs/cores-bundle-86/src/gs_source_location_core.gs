fn valid_line(hl:int, line:int) -> int = hl == 0 ? 1 : (line >= 1 ? 1 : 0);
fn valid_col(hc:int, hl:int, col:int) -> int = hc == 0 ? 1 : (hl == 0 ? 0 : (col >= 1 ? 1 : 0));
fn valid_focus(hl:int, line:int, hc:int, col:int) -> int =
  valid_line(hl, line) == 0 ? 0 : valid_col(hc, hl, col);
fn focus_error(hl:int, line:int, hc:int, col:int) -> int =
  valid_line(hl, line) == 0 ? 1 : (valid_col(hc, hl, col) == 0 ? 2 : 0);
fn matches_line(hl:int, line:int, is_file:int, nl:int, nel:int) -> int =
  hl == 0 ? (is_file != 0 ? 1 : 0) : (line < nl ? 0 : (line > nel ? 0 : 1));
fn col_start_ok(line:int, col:int, nl:int, nc:int) -> int =
  line == nl ? (col < nc ? 0 : 1) : 1;
fn col_end_ok(line:int, col:int, nel:int, nec:int) -> int =
  line == nel ? (col >= nec ? 0 : 1) : 1;
fn matches_col(hc:int, line:int, col:int, nl:int, nc:int, nel:int, nec:int) -> int =
  hc == 0 ? 1 : (col_start_ok(line, col, nl, nc) == 0 ? 0 : col_end_ok(line, col, nel, nec));
fn is_innermost(is_owner:int) -> int = is_owner == 0 ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? valid_line(a, b) :
  op == 1 ? valid_col(a, b, c) :
  op == 2 ? valid_focus(a, b, c, d) :
  op == 3 ? focus_error(a, b, c, d) :
  op == 4 ? matches_line(a, b, c, d, e) :
  op == 5 ? matches_col(a, b, c, d, e, f, g) :
  op == 6 ? is_innermost(a) :
  999;
