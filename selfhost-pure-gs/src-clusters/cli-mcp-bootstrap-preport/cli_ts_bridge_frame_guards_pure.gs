// Pure-GS extraction: src/cli.mjs:16026-16125 (generateTypeScriptBridge frame validation + encode/decode guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn receipt_ok(has_r: int, is_ver: int, has_p: int) -> int =
  (has_r == 1 && is_ver == 1 && has_p == 1) ? 1 : 0;

fn encode_mode(has_reg: int, flat_cnt: int) -> int =
  has_reg == 1 ? 0 : (flat_cnt * 8);

fn text_frame_valid(body_len: int, code_units: int) -> int =
  (body_len >= 8 && body_len == (8 + code_units * 2)) ? 1 : 0;

fn ints_frame_valid(body_len: int) -> int =
  (body_len % 8) == 0 ? 1 : 0;

fn scalar_frame_valid(body_len: int) -> int =
  body_len == 8 ? 1 : 0;

fn scalar_decode_kind(res_type: int, js_num: int) -> int =
  res_type == 1 ? 1 : (js_num == 1 ? 2 : 3);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? receipt_ok(a, b, c) :
  op == 1 ? encode_mode(a, b) :
  op == 2 ? text_frame_valid(a, b) :
  op == 3 ? ints_frame_valid(a) :
  op == 4 ? scalar_frame_valid(a) :
  op == 5 ? scalar_decode_kind(a, b) :
  99;
