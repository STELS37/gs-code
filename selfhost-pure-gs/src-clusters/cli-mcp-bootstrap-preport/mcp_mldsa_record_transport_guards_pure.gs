// Pure-GS extraction: src/mcp-stdio.mjs:4786-4885 (bindNativeMlDsaRecordTransport + arena pages)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn geom_ok(ws_len: int, in_base: int, sig_base: int, rnd_base: int, msg_base: int, min_w: int, cap_b: int) -> int =
  (ws_len <= in_base &&
   sig_base >= in_base + 1224 &&
   rnd_base >= sig_base + 1157 &&
   msg_base >= rnd_base + 8 &&
   msg_base == min_w &&
   min_w <= 1073741823 &&
   cap_b >= min_w * 4 &&
   cap_b <= 4294967295) ? 1 : 0;

fn budget_ok(b: int) -> int =
  (b >= 1 && b <= 4294967295) ? 1 : 0;

fn frame_words(mode: int, ctx_len: int, msg_len: int, min_w: int, cap_b: int) -> int =
  ctx_len > 255 ? 0 :
  (mode == 0 ?
    ((min_w <= 1073741823 && min_w * 4 <= cap_b) ? min_w : 0) :
    ((2 + ctx_len + msg_len > 4294967231) ? 0 :
      ((min_w + ((2 + ctx_len + msg_len + 3) / 4) <= 1073741823 &&
        (min_w + ((2 + ctx_len + msg_len + 3) / 4)) * 4 <= cap_b) ?
        (min_w + ((2 + ctx_len + msg_len + 3) / 4)) : 0)));

fn resp_action(status_ok: int, out_len: int, code: int, mode: int, extent: int, b_max: int) -> int =
  (status_ok == 0 || out_len < 4) ? 10 :
  (code == 0 && out_len == 4 + extent) ? 0 :
  (code == 2 && out_len == 4) ? (mode == 2 ? 20 : 2) :
  (code == 3 && out_len == 4 && mode == 1) ? 3 :
  (code != 1 || out_len != 4) ? 11 :
  b_max == 1 ? 12 : 1;

fn next_budget(b: int) -> int =
  (b == 0 || b > 4294967295) ? 0 :
  b >= 2147483648 ? 4294967295 : b * 2;

fn verify_val(v: int) -> int =
  v <= 1 ? v : 99;

fn arena_pages(cap_b: int) -> int =
  (cap_b < 1 || cap_b > 4294967295) ? 0 : (cap_b + 65535) / 65536;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? geom_ok(a, b, c, d, e, f, g) :
  op == 1 ? budget_ok(a) :
  op == 2 ? frame_words(a, b, c, d, e) :
  op == 3 ? resp_action(a, b, c, d, e, f) :
  op == 4 ? next_budget(a) :
  op == 5 ? verify_val(a) :
  op == 6 ? arena_pages(a) :
  99;
