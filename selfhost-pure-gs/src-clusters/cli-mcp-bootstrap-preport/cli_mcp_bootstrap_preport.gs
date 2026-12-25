// Pure-GS zero-libc pre-port core for src/selfhost/bootstrap-targets.mjs,
// src/cli.mjs, and src/mcp-stdio.mjs pure routing/dispatch/validation logic.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: full selftest suite (0 = PASS, nonzero = failure code 1..21)
//   mode=1: bootstrap-targets router (target_id 1..9, has_source, is_receipt) -> emitter 11..19 or 0 reject
//   mode=2: mcp-stdio JSON-RPC router (has_id, is_notif, method_id, payload_len, max_len) -> action code
//   mode=3: cli command dispatch validator (cmd_id, argc, min_argc, max_argc) -> cmd_id or 0 reject
//   mode=4: physical-buffer / word-table bounds (offset, length, cap, word_width) -> 1 ok, 0 reject
//   mode=5: zero-libc capability admission gate (is_zero_libc, has_det, interp_cnt, needed_cnt) -> 1 ok, 0 reject

fn bt_route(target_id:int, has_source:int, is_receipt:int) -> int =
  (has_source == 0 || target_id < 1 || target_id > 9) ? 0 :
  ((target_id == 5 || target_id == 6) ? (is_receipt != 0 ? 16 : 15) :
  ((target_id == 7 || target_id == 8) ? (is_receipt != 0 ? 18 : 17) :
  (10 + target_id)));

fn mcp_route(has_id:int, is_notif:int, method_id:int, payload_len:int, max_len:int) -> int =
  (payload_len < 0 || max_len <= 0 || payload_len > max_len) ? 98 :
  ((is_notif != 0 || has_id == 0) ? 0 :
  (method_id == 1 ? 1 :
  (method_id == 2 ? 2 :
  (method_id == 3 ? 3 : 99))));

fn cli_dispatch(cmd_id:int, argc:int, min_argc:int, max_argc:int) -> int =
  (cmd_id >= 1 && cmd_id <= 64 && min_argc >= 0 && max_argc >= min_argc && argc >= min_argc && argc <= max_argc) ? cmd_id : 0;

fn bt_buf_ok(offset:int, length:int, cap:int, width:int) -> int =
  (offset >= 0 && length >= 0 && cap >= 0 && offset + length <= cap &&
   (width == 8 || width == 16 || width == 32 || width == 64)) ? 1 : 0;

fn cli_cap_ok(is_zero_libc:int, has_det:int, interp_cnt:int, needed_cnt:int) -> int =
  (is_zero_libc != 0 && has_det != 0 && interp_cnt == 0 && needed_cnt == 0) ? 1 : 0;

fn preport_selftest() -> int =
  bt_route(1, 1, 0) != 11 ? 1 :
  (bt_route(2, 1, 0) != 12 ? 2 :
  (bt_route(4, 1, 0) != 14 ? 3 :
  (bt_route(5, 1, 0) != 15 ? 4 :
  (bt_route(5, 1, 1) != 16 ? 5 :
  (bt_route(7, 1, 1) != 18 ? 6 :
  (bt_route(9, 1, 0) != 19 ? 7 :
  (bt_route(10, 1, 0) != 0 ? 8 :
  (bt_route(1, 0, 0) != 0 ? 9 :
  (mcp_route(1, 0, 1, 128, 4096) != 1 ? 10 :
  (mcp_route(1, 0, 2, 128, 4096) != 2 ? 11 :
  (mcp_route(1, 0, 3, 128, 4096) != 3 ? 12 :
  (mcp_route(0, 1, 4, 64, 4096) != 0 ? 13 :
  (mcp_route(1, 0, 99, 64, 4096) != 99 ? 14 :
  (mcp_route(1, 0, 1, 5000, 4096) != 98 ? 15 :
  (cli_dispatch(12, 3, 2, 5) != 12 ? 16 :
  (cli_dispatch(12, 1, 2, 5) != 0 ? 17 :
  (bt_buf_ok(0, 64, 128, 64) != 1 ? 18 :
  (bt_buf_ok(0, 64, 128, 24) != 0 ? 19 :
  (cli_cap_ok(1, 1, 0, 0) != 1 ? 20 :
  (cli_cap_ok(1, 1, 1, 0) != 0 ? 21 : 0))))))))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? preport_selftest() :
  (mode == 1 ? bt_route(a, b, c) :
  (mode == 2 ? mcp_route(a, b, c, d, e) :
  (mode == 3 ? cli_dispatch(a, b, c, d) :
  (mode == 4 ? bt_buf_ok(a, b, c, d) :
  (mode == 5 ? cli_cap_ok(a, b, c, d) : 99)))));
