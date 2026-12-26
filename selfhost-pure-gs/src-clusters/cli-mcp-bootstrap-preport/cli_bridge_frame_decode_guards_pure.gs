// Pure-GS extraction: src/cli.mjs:16126-16225 (resident/text/ints/scalar GS ELF frame decode + receipt guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn resident_domain_violation(exit_status: int, res_status: int, res_len: int, stdout_len: int) -> int =
  (exit_status == 0 && res_status == 3 && res_len == 0 && stdout_len == 16) ? 1 : 0;

fn resident_frame_valid(exit_status: int, res_status: int, res_len: int, stdout_len: int) -> int =
  (exit_status == 0 && stdout_len >= 16 && res_status == 0 && stdout_len == 16 + res_len) ? 1 : 0;

fn text_frame_valid(exit_status: int, code_units: int, stdout_len: int) -> int =
  (exit_status == 0 && stdout_len >= 8 && stdout_len == 8 + code_units * 2) ? 1 : 0;

fn ints_frame_valid(exit_status: int, count: int, stdout_len: int) -> int =
  (exit_status == 0 && stdout_len >= 8 && stdout_len == 8 + count * 8) ? 1 : 0;

fn scalar_frame_valid(exit_status: int, stdout_len: int) -> int =
  (exit_status == 0 && stdout_len == 8) ? 1 : 0;

fn violation_action(is_violation: int, has_fallback: int) -> int =
  is_violation == 0 ? 0 : (has_fallback == 1 ? 1 : 2);

fn receipt_verified_ok(has_receipt: int, is_verified: int) -> int =
  (has_receipt == 1 && is_verified == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? resident_domain_violation(a, b, c, d) :
  op == 1 ? resident_frame_valid(a, b, c, d) :
  op == 2 ? text_frame_valid(a, b, c) :
  op == 3 ? ints_frame_valid(a, b, c) :
  op == 4 ? scalar_frame_valid(a, b) :
  op == 5 ? violation_action(a, b) :
  op == 6 ? receipt_verified_ok(a, b) :
  99;
