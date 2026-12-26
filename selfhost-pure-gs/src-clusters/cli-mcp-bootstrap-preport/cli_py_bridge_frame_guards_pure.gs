// Pure-GS extraction: src/cli.mjs:16226-16325 (generatePythonBridge encode/decode frame guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn py_default_mode(has_fallback: int) -> int =
  has_fallback == 1 ? 1 : 0;

fn py_encode_mode(has_region_param: int) -> int =
  has_region_param == 1 ? 1 : 0;

fn py_res_text_body_ok(body_len: int, code_units: int) -> int =
  (body_len >= 8 && body_len == 8 + code_units * 2) ? 1 : 0;

fn py_res_ints_body_ok(body_len: int) -> int =
  (body_len % 8 == 0) ? 1 : 0;

fn py_res_scalar_body_ok(body_len: int) -> int =
  body_len == 8 ? 1 : 0;

fn py_res_status_action(rc: int, stdout_len: int, res_status: int, res_len: int) -> int =
  (rc != 0 || stdout_len < 16) ? 3 :
  ((res_status == 3 && res_len == 0 && stdout_len == 16) ? 2 :
  ((res_status == 0 && stdout_len == 16 + res_len) ? 1 : 3));

fn py_text_frame_ok(rc: int, stdout_len: int, code_units: int) -> int =
  (rc == 0 && stdout_len >= 8 && stdout_len == 8 + code_units * 2) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? py_default_mode(a) :
  op == 1 ? py_encode_mode(a) :
  op == 2 ? py_res_text_body_ok(a, b) :
  op == 3 ? py_res_ints_body_ok(a) :
  op == 4 ? py_res_scalar_body_ok(a) :
  op == 5 ? py_res_status_action(a, b, c, d) :
  op == 6 ? py_text_frame_ok(a, b, c) :
  99;
