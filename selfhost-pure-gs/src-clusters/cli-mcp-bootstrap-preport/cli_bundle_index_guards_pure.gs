// Pure-GS extraction: src/cli.mjs:16726-16825 (ESM & Python resident bundle index guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn js_domain_err_rethrow(is_domain_err: int, exit_code: int) -> int =
  is_domain_err != 0 ? (exit_code == 0 ? 3 : exit_code) : 0;

fn js_comma_needed(method_count: int) -> int =
  method_count > 0 ? 1 : 0;

fn js_close_throw(err_count: int) -> int =
  err_count > 0 ? 1 : 0;

fn py_bundle_entry_ok(is_verified_elf: int, has_py_bridge: int) -> int =
  (is_verified_elf != 0 && has_py_bridge != 0) ? 1 : 0;

fn py_bundle_mode(is_resident: int, has_py_res_bridge: int) -> int =
  (is_resident != 0 && has_py_res_bridge != 0) ? 1 : 0;

fn py_handle_lazy_open(has_handle: int) -> int =
  has_handle == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? js_domain_err_rethrow(a, b) :
  op == 1 ? js_comma_needed(a) :
  op == 2 ? js_close_throw(a) :
  op == 3 ? py_bundle_entry_ok(a, b) :
  op == 4 ? py_bundle_mode(a, b) :
  op == 5 ? py_handle_lazy_open(a) :
  99;
