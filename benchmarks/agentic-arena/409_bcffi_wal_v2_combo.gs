import std/bindgen_c_ffi
import std/wal_frame

// Pillar 5 ABI v2: C FFI pointer alignment + WAL1 monotonic seq/CRC.
fn solve(addr:int, seq:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (addr + 16 + seq + 256) : -1;
