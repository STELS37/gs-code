fn workspace_bytes() -> int = 8192;
fn pages_valid(pages:int) -> int = pages >= 1 ? (pages <= 65536 ? 1 : 0) : 0;
fn release_cap(req:int) -> int = req * 4 > 65536 ? req * 4 : 65536;
fn need_realloc(has_ws:int, ws_b:int, req_b:int) -> int =
  has_ws == 0 ? 1 :
  ws_b < req_b ? 1 :
  ws_b > release_cap(req_b) ? 1 : 0;
fn fb_valid(w:int, h:int, rgba_len:int) -> int =
  w <= 0 ? 0 :
  w > 2147483647 ? 0 :
  h <= 0 ? 0 :
  h > 2147483647 ? 0 :
  rgba_len == w * h * 4 ? 1 : 0;
fn filtered_bytes(rgba_len:int, h:int) -> int = rgba_len + h;
fn capacity_bytes(filtered:int, f_div8:int) -> int = 67 + filtered + f_div8;
fn arena_words(out_w:int, f_w:int) -> int = 2048 + out_w + f_w;
fn total_bytes(arena_w:int, rgba_len:int) -> int = arena_w * 4 + rgba_len;
fn result_valid(acc:int, status:int, start:int, count:int, out_w:int) -> int =
  acc != 1 ? 0 :
  status != 1 ? 0 :
  start != 8192 ? 0 :
  count <= out_w * 4 ? 1 : 0;
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? workspace_bytes() :
  op == 1 ? pages_valid(a) :
  op == 2 ? need_realloc(a, b, c) :
  op == 3 ? fb_valid(a, b, c) :
  op == 4 ? filtered_bytes(a, b) :
  op == 5 ? capacity_bytes(a, b) :
  op == 6 ? arena_words(a, b) :
  op == 7 ? total_bytes(a, b) :
  op == 8 ? result_valid(a, b, c, d, e) :
  op == 9 ? release_cap(a) : 999;
