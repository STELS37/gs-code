// Pure-GS extraction: src/cli.mjs:19026-19125 (native renderer protocol request/reply guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn req_id_monotonic_ok(is_safe_int: int, id: int, last_req: int) -> int =
  (is_safe_int != 0 && id > last_req) ? 1 : 0;

fn rev_conflict_check(refresh_req: int, msg_rev: int, session_rev: int) -> int =
  (refresh_req != 0 || msg_rev != session_rev) ? 1 : 0;

fn invoke_reply_status(res_rejected: int, is_preview: int) -> int =
  res_rejected != 0 ? 1 : (is_preview != 0 ? 2 : 3);

fn error_reply_action(http_status: int) -> int =
  http_status == 409 ? 1 : (http_status == 400 ? 2 : 3);

fn raster_frame_ok(is_bool_red: int, exact_keys_ok: int) -> int =
  (is_bool_red != 0 && exact_keys_ok != 0) ? 1 : 0;

fn collection_window_ok(has_col: int, is_safe_start: int) -> int =
  (has_col != 0 && is_safe_start != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? req_id_monotonic_ok(a, b, c) :
  op == 1 ? rev_conflict_check(a, b, c) :
  op == 2 ? invoke_reply_status(a, b) :
  op == 3 ? error_reply_action(a) :
  op == 4 ? raster_frame_ok(a, b) :
  op == 5 ? collection_window_ok(a, b) : 0;
