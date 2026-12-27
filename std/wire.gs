// Canonical GS Standard Library: std/wire (ABI v1)
// Scalar contract facade matching src/stdlib/wire.gs (no duplicated engine).
import "std/hdr_status.gs"
import "std/binary.gs"

/// [wire] std wire padded words. Params: (byte_len). Returns: int (negative/non-zero signals contract error).
fn std_wire_padded_words(byte_len:int) -> int =
  gs_c_8() + ((std_max(0, byte_len) + 3) / 4);

/// Restored Wave 6 (dfaee1897): wire out-of-memory status code.
fn std_wire_status_oom() -> int = 3;
