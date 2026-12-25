// Canonical GS Standard Library: std/lz4 (ABI v1)
// LZ4 block format bounded encoder/decoder contracts (offset>=1, zero-heap, OOB-safe).
import std/bits

fn std_lz4_min_match() -> int = 4;
fn std_lz4_max_offset() -> int = 65535;
fn std_lz4_offset_ok(offset:int, out_pos:int) -> int =
  (offset >= 1 && offset <= 65535 && offset <= out_pos) ? 1 : 0;
