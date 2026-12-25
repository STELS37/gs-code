fn limit_value(idx:int) -> int =
  (idx == 0) ? 2147483647 :
  (idx == 1) ? 1024 :
  (idx == 2) ? 65536 :
  (idx == 3) ? 262144 :
  (idx == 4) ? 2000000 :
  (idx == 5) ? 200000 :
  (idx == 6) ? 128 : 0;

fn limit_valid_idx(idx:int) -> int =
  (idx <= 6) ? 1 : 0;

fn req_valid(is_int32:int, ws_safe:int, ws_nonneg:int) -> int =
  (is_int32 == 1) ? ((ws_safe == 1) ? ((ws_nonneg == 1) ? 1 : 0) : 0) : 0;

fn frame_bytes(input_len:int) -> int =
  16 + input_len * 4;

fn elem_offset(i:int) -> int =
  16 + i * 4;

fn within_width(w:int) -> int =
  (w <= 1024) ? 1 : 0;

fn within_rows(r:int) -> int =
  (r <= 65536) ? 1 : 0;

fn within_row_cells(c:int) -> int =
  (c <= 262144) ? 1 : 0;

fn within_work(work:int) -> int =
  (work <= 2000000) ? 1 : 0;

fn within_coeff_abs(abs_v:int) -> int =
  (abs_v <= 2147483647) ? 1 : 0;

fn effective_work(req_work:int) -> int =
  (req_work == 0) ? 200000 : ((req_work > 2000000) ? 2000000 : req_work);

fn frame_bytes_checked(is_int32:int, ws_safe:int, ws_nonneg:int, input_len:int) -> int =
  (req_valid(is_int32, ws_safe, ws_nonneg) == 1) ? frame_bytes(input_len) : 0;

fn rows_x_width_ok(rows:int, width:int) -> int =
  (rows <= 65536) ? ((width <= 1024) ? (((rows * width) <= 262144) ? 1 : 0) : 0) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? limit_value(a) :
  (mode == 1) ? limit_valid_idx(a) :
  (mode == 2) ? req_valid(a, b, c) :
  (mode == 3) ? frame_bytes(a) :
  (mode == 4) ? elem_offset(a) :
  (mode == 5) ? within_width(a) :
  (mode == 6) ? within_rows(a) :
  (mode == 7) ? within_row_cells(a) :
  (mode == 8) ? within_work(a) :
  (mode == 9) ? within_coeff_abs(a) :
  (mode == 10) ? effective_work(a) :
  (mode == 11) ? frame_bytes_checked(a, b, c, d) :
  (mode == 12) ? rows_x_width_ok(a, b) : 0;
