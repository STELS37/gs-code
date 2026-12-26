fn disp_prefix_req_ok(has_root: int, tokens_len: int) -> int =
  (has_root != 0 && tokens_len > 0) ? 1 : 0;

fn disp_eliminated_rows(logical_rows: int, eval_rows: int) -> int =
  logical_rows >= eval_rows ? (logical_rows - eval_rows) : 0;

fn disp_config_ok(fns_ok: int, cfg_pos: int, limits_pos: int, wait_ok: int, reuse_bool: int) -> int =
  (fns_ok != 0 && cfg_pos != 0 && limits_pos != 0 && wait_ok != 0 && reuse_bool != 0) ? 1 : 0;

fn disp_check_owned_ok(closed: int, is_owned: int) -> int =
  (closed == 0 && is_owned != 0) ? 1 : 0;

fn disp_sel_oversized(rows: int, max_batch_tokens: int, bytes: int, max_out_bytes: int) -> int =
  (rows > max_batch_tokens || bytes > max_out_bytes) ? 1 : 0;

fn disp_sel_can_add(group_len: int, max_req: int, same_key: int, next_rows: int, max_tokens: int, next_bytes: int, max_bytes: int) -> int =
  (group_len < max_req && same_key != 0 && next_rows <= max_tokens && next_bytes <= max_bytes) ? 1 : 0;

fn disp_sched_skip(running: int, closed: int, queue_len: int) -> int =
  (running != 0 || closed != 0 || queue_len == 0) ? 1 : 0;

fn disp_sched_immediate(group_len: int, max_req: int, rows: int, max_tokens: int, bytes: int, max_bytes: int, delay_ms: int) -> int =
  (group_len >= max_req || rows >= max_tokens || bytes >= max_bytes || delay_ms == 0) ? 1 : 0;

fn mcp_lang_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? disp_prefix_req_ok(a, b) :
  (op == 1 ? disp_eliminated_rows(a, b) :
  (op == 2 ? disp_config_ok(a, b, c, d, e) :
  (op == 3 ? disp_check_owned_ok(a, b) :
  (op == 4 ? disp_sel_oversized(a, b, c, d) :
  (op == 5 ? disp_sel_can_add(a, b, c, d, e, f, g) :
  (op == 6 ? disp_sched_skip(a, b, c) :
  disp_sched_immediate(a, b, c, d, e, f, g))))))));
