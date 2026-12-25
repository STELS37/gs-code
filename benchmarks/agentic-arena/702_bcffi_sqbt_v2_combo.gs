import std/bindgen_c_ffi
import std/sqlite_ro_btree

// Pillar 5 ABI v2: C FFI pointer alignment + SQLite3 B-tree leaf header.
fn solve(addr:int, pt:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && sqbt_page_type_ok(99) == 0 in
  (pos && neg) ? (addr + 16 + sqbt_hdr_bytes(pt) + 4096) : -1;
