import std/bindgen_c_ffi
import std/sqlite_ro_header

// Pillar 5 ABI v2: C FFI pointer alignment + SQLite3 read-only header.
fn solve(addr:int, page_size:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && sqhdr_page_size_ok(1000) == 0 in
  (pos && neg) ? (addr + 16 + page_size + sqhdr_size_bytes()) : -1;
