// Pure-GS extraction: src/cli.mjs:16326-16425 (bundle export name uniqueness + py bridge frame guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn py_ints_frame_ok(count: int, stdout_len: int) -> int =
  stdout_len == 8 + count * 8 ? 1 : 0;

fn py_scalar_frame_ok(rc: int, stdout_len: int) -> int =
  (rc == 0 && stdout_len == 8) ? 1 : 0;

fn py_domain_violation_hit(rc: int, stdout_len: int) -> int =
  (rc == 3 && stdout_len == 0) ? 1 : 0;

fn export_name_unique(count: int, already_used: int) -> int =
  (count <= 1 && already_used == 0) ? 1 : 0;

fn bundle_js_entry_ok(is_verified_elf: int, has_ts_bridge: int) -> int =
  (is_verified_elf == 1 && has_ts_bridge == 1) ? 1 : 0;

fn bundle_py_entry_ok(is_verified_elf: int, has_py_bridge: int) -> int =
  (is_verified_elf == 1 && has_py_bridge == 1) ? 1 : 0;

fn export_alias_needed(export_eq_fn: int) -> int =
  export_eq_fn == 1 ? 0 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? py_ints_frame_ok(a, b) :
  op == 1 ? py_scalar_frame_ok(a, b) :
  op == 2 ? py_domain_violation_hit(a, b) :
  op == 3 ? export_name_unique(a, b) :
  op == 4 ? bundle_js_entry_ok(a, b) :
  op == 5 ? bundle_py_entry_ok(a, b) :
  op == 6 ? export_alias_needed(a) :
  99;
