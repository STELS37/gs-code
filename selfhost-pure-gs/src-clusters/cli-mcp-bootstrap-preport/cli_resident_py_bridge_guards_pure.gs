// Pure-GS extraction: src/cli.mjs:16526-16625 (resident bridge framing status & python bridge guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn read_exact_take(need_rem: int, pending_len: int) -> int =
  pending_len < need_rem ? pending_len : need_rem;

fn exchange_status_kind(status: int, length: int) -> int =
  (status == 3 && length == 0) ? 3 :
  (status != 0 ? 2 :
  (length > 0 ? 1 : 0));

fn call_guard_ok(closed: int) -> int =
  closed == 0 ? 1 : 0;

fn close_exit_ok(exit_status: int, has_signal: int) -> int =
  (exit_status == 0 && has_signal == 0) ? 1 : 0;

fn receipt_verified_ok(has_receipt: int, is_verified: int, is_resident: int) -> int =
  (has_receipt != 0 && is_verified != 0 && is_resident != 0) ? 1 : 0;

fn flat_slot_kind(type_code: int) -> int =
  type_code == 1 ? 1 : (type_code == 2 ? 2 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? read_exact_take(a, b) :
  op == 1 ? exchange_status_kind(a, b) :
  op == 2 ? call_guard_ok(a) :
  op == 3 ? close_exit_ok(a, b) :
  op == 4 ? receipt_verified_ok(a, b, c) :
  op == 5 ? flat_slot_kind(a) :
  99;
