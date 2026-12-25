// Canonical GS Standard Library: std/wire (ABI v1)
// Scalar contract facade matching src/stdlib/wire.gs (no duplicated engine).
import std/binary

fn std_wire_header_words() -> int = 8;
fn std_wire_status_ok() -> int = 1;
fn std_wire_status_oom() -> int = 3;

fn std_wire_padded_words(byte_len:int) -> int =
  std_wire_header_words() + ((std_max(0, byte_len) + 3) / 4);
