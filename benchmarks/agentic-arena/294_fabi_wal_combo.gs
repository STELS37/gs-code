import std/frame-abi
import std/wal_frame

// Cross-module: Frame ABI v1 constants + WAL1 strict monotonic seq/CRC witness.
fn solve(hdr_words:int, seq:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = fabi_err_bad_magic() == 1 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (hdr_words * 10 + 1 + seq + 256) : -1;
