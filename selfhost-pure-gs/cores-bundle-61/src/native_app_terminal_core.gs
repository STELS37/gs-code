fn should_escape_char(code:int) -> int =
  (code >= 32) ?
    ((code >= 127) ? ((code >= 160) ? 0 : 1) : 0) : 1;

fn node_visible(has_when:int, when_val:int) -> int =
  (has_when == 0) ? 1 : ((when_val == 1) ? 1 : 0);

fn window_range_start(count:int, start:int) -> int =
  (count > 0) ? (start + 1) : 0;

fn window_range_end(count:int, start:int, size:int) -> int =
  ((start + size) >= count) ? count : (start + size);

fn classify_node_kind(kind_id:int) -> int =
  (kind_id == 1) ? 1 :
  ((kind_id == 2) ? 2 :
  ((kind_id == 3) ? 3 :
  ((kind_id == 4) ? 4 :
  ((kind_id == 5) ? 5 :
  ((kind_id == 6) ? 6 : 0)))));

fn use_affine_matrix(has_transform:int, shape_kind:int) -> int =
  (has_transform == 1) ?
    ((shape_kind == 1) ? 1 : ((shape_kind == 2) ? 1 : 0)) : 0;

fn resolve_shape_kind(has_transform:int, has_matrix:int, shape_kind:int) -> int =
  (has_transform == 1) ?
    ((has_matrix == 0) ?
      ((shape_kind == 3) ? 3 : 4) : shape_kind) : shape_kind;

fn should_rerender_after_cmd(cmd_mode:int, result_status:int) -> int =
  (cmd_mode == 1) ? ((result_status == 1) ? 1 : 0) : 0;

fn terminal_is_tty(in_tty:int, out_tty:int) -> int =
  (in_tty == 1) ? ((out_tty == 1) ? 1 : 0) : 0;

fn window_item_to_index(item_num:int) -> int =
  (item_num >= 1) ? (item_num - 1) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? should_escape_char(a) :
  (mode == 1) ? node_visible(a, b) :
  (mode == 2) ? window_range_start(a, b) :
  (mode == 3) ? window_range_end(a, b, c) :
  (mode == 4) ? classify_node_kind(a) :
  (mode == 5) ? use_affine_matrix(a, b) :
  (mode == 6) ? resolve_shape_kind(a, b, c) :
  (mode == 7) ? should_rerender_after_cmd(a, b) :
  (mode == 8) ? terminal_is_tty(a, b) :
  (mode == 9) ? window_item_to_index(a) :
  999;
