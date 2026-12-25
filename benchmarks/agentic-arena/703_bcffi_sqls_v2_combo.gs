import std/bindgen_c_ffi
import std/sqlite_ro_schema

// Pillar 5 ABI v2: C FFI pointer alignment + SQLite3 sqlite_schema row.
fn solve(addr:int, ncols:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (addr + 16 + ncols + 2) : -1;
