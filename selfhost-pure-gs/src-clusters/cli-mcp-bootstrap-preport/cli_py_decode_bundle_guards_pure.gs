// Pure-GS extraction: src/cli.mjs:16626-16725 (python resident decode/close & bundle index guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn py_decode_kind(res_type: int) -> int =
  res_type == 1 ? 1 : (res_type == 2 ? 2 : 0);

fn py_status_kind(status: int, length: int) -> int =
  (status == 3 && length == 0) ? 3 :
  (status != 0 ? 2 :
  (length > 0 ? 1 : 0));

fn py_close_ok(rc: int) -> int =
  rc == 0 ? 1 : 0;

fn py_stdin_close_needed(has_stdin: int, already_closed: int) -> int =
  (has_stdin != 0 && already_closed == 0) ? 1 : 0;

fn bundle_entry_ok(is_verified_elf: int, has_ts_bridge: int) -> int =
  (is_verified_elf != 0 && has_ts_bridge != 0) ? 1 : 0;

fn bundle_resident_emit(is_resident: int, has_resident_bridge: int) -> int =
  (is_resident != 0 && has_resident_bridge != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? py_decode_kind(a) :
  op == 1 ? py_status_kind(a, b) :
  op == 2 ? py_close_ok(a) :
  op == 3 ? py_stdin_close_needed(a, b) :
  op == 4 ? bundle_entry_ok(a, b) :
  op == 5 ? bundle_resident_emit(a, b) :
  99;
