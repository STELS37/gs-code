// Canonical GS Standard Library: std/wire (ABI v1)
// Scalar contract facade matching src/stdlib/wire.gs (no duplicated engine).
import std/hdr_status
import std/binary

fn std_wire_status_oom() -> int = 3;

fn std_wire_padded_words(byte_len:int) -> int =
  gs_c_8() + ((std_max(0, byte_len) + 3) / 4);
